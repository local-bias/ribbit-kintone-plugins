import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getDeepActiveElement, isEventInside } from '@repo/shadow-dom/runtime';
import { ClipboardPaste, Copy, GripVertical, Trash2 } from 'lucide-react';
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from 'react';
import { cn } from '../../lib/cn';
import { ConfigSidebar, ConfigSidebarCommonItem } from './config-shell';

export interface SidebarConditionBase {
  id: string;
}

export interface ConfigConditionSidebarLabels {
  appendButton: string;
  commonTab: string;
  contextCopy: string;
  contextPaste: string;
  contextDelete: string;
  dragHandle: string;
}

const DEFAULT_SIDEBAR_LABELS: ConfigConditionSidebarLabels = {
  appendButton: '新しい設定',
  commonTab: '共通設定',
  contextCopy: 'この設定をコピー',
  contextPaste: 'コピーした設定を貼り付け',
  contextDelete: 'この設定を削除',
  dragHandle: 'ドラッグして並べ替え',
};

export interface ConfigConditionSidebarMenuItem<T extends SidebarConditionBase> {
  id: string;
  label: (target: T) => ReactNode;
  icon?: (target: T) => ReactNode;
  tone?: 'default' | 'destructive';
  disabled?: (target: T) => boolean;
  onSelect: (target: T) => void | Promise<void>;
}

export interface ConfigConditionSidebarProps<T extends SidebarConditionBase> {
  conditions: readonly T[];
  selectedId: string | null;
  onSelect: (condition: T | null) => void;
  onAppend: () => void;
  onReorder: (nextConditions: T[]) => void;
  onDelete: (id: string) => void;
  onCopy?: (condition: T) => void | Promise<void>;
  onPaste?: (targetCondition: T) => void | Promise<void>;
  extraMenuItems?: readonly ConfigConditionSidebarMenuItem<T>[];
  renderLabel: (params: { condition: T; index: number; active: boolean }) => ReactNode;
  showCommonTab?: boolean;
  labels?: Partial<ConfigConditionSidebarLabels>;
}

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

function getEnabledMenuItems(menu: HTMLElement | null): HTMLButtonElement[] {
  if (!menu) return [];
  return Array.from(
    menu.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)')
  );
}

function SortableSidebarRow<T extends SidebarConditionBase>({
  condition,
  index,
  active,
  dragHandleLabel,
  renderLabel,
  onSelect,
  onContextMenu,
}: {
  condition: T;
  index: number;
  active: boolean;
  dragHandleLabel: string;
  renderLabel: (params: { condition: T; index: number; active: boolean }) => ReactNode;
  onSelect: () => void;
  onContextMenu: (event: ReactMouseEvent<HTMLDivElement>, conditionId: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: condition.id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onContextMenu={(event) => onContextMenu(event, condition.id)}
      className={cn(
        'grid grid-cols-[auto_1fr] border-0 border-r-2 bg-surface',
        'transition-[color,background-color,border-color,box-shadow] duration-150 ease-[var(--rb-ease)]',
        active
          ? 'border-r-primary bg-primary-wash text-primary active:bg-primary-wash-active'
          : 'border-r-transparent text-fg-body hover:bg-surface-subtle active:bg-primary-wash-active',
        isDragging && 'relative z-20 bg-surface shadow-elev-3'
      )}
    >
      <button
        type='button'
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={dragHandleLabel}
        className={cn(
          'grid touch-none place-items-center border-0 bg-transparent p-4 text-fg-subtle outline-none hover:text-fg-muted',
          'focus-visible:shadow-focus-inset',
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        <GripVertical className='h-5 w-5' strokeWidth={1.6} />
      </button>
      <button
        type='button'
        aria-current={active ? 'page' : undefined}
        onClick={onSelect}
        className={cn(
          'flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent py-2.5 pr-4 pl-0 text-left text-md leading-5',
          'focus-visible:outline-none focus-visible:shadow-focus-inset',
          active ? 'font-medium text-primary' : 'text-fg-body'
        )}
      >
        <span className='min-w-0 flex-1'>{renderLabel({ condition, index, active })}</span>
      </button>
    </div>
  );
}

/**
 * ドラッグ並べ替え（`@dnd-kit`）と Top Layer 右クリックメニュー（コピー／貼り付け／削除）を備えた
 * プラグイン設定画面の共通条件サイドバー（Jotai 非依存）。
 */
export function ConfigConditionSidebar<T extends SidebarConditionBase>({
  conditions,
  selectedId,
  onSelect,
  onAppend,
  onReorder,
  onDelete,
  onCopy,
  onPaste,
  extraMenuItems,
  renderLabel,
  showCommonTab = false,
  labels: labelsProp,
}: ConfigConditionSidebarProps<T>) {
  const labels: ConfigConditionSidebarLabels = { ...DEFAULT_SIDEBAR_LABELS, ...labelsProp };
  const nativePopover = supportsNativePopover();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isOpenRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const [contextTargetId, setContextTargetId] = useState<string | null>(null);
  const [fallbackOpen, setFallbackOpen] = useState(false);

  const positionMenu = useCallback((menu: HTMLDivElement, clientX: number, clientY: number) => {
    menu.style.left = '0px';
    menu.style.top = '0px';
    const rect = menu.getBoundingClientRect();
    const menuWidth = rect.width > 0 ? rect.width : 240;
    const menuHeight = rect.height > 0 ? rect.height : 150;
    const left = Math.min(Math.max(12, clientX), Math.max(12, window.innerWidth - menuWidth - 12));
    const top = Math.min(Math.max(12, clientY), Math.max(12, window.innerHeight - menuHeight - 12));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const restoreFocus = useCallback(() => {
    const prev = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prev?.isConnected && typeof prev.focus === 'function') {
      prev.focus();
    }
  }, []);

  const closeMenu = useCallback(
    (shouldRestoreFocus = true) => {
      if (!isOpenRef.current) {
        return;
      }
      isOpenRef.current = false;
      const menu = menuRef.current;
      if (nativePopover && menu && typeof menu.hidePopover === 'function') {
        try {
          menu.hidePopover();
        } catch {
          // すでに閉じている場合は無視
        }
      }
      setFallbackOpen(false);
      setContextTargetId(null);
      if (shouldRestoreFocus) {
        restoreFocus();
      }
    },
    [nativePopover, restoreFocus]
  );

  const attachMenuRef = useCallback(
    (el: HTMLDivElement | null) => {
      menuRef.current = el;
      if (!el) {
        return;
      }
      const onToggle = (event: Event) => {
        const nextOpen = (event as ToggleEvent).newState === 'open';
        isOpenRef.current = nextOpen;
        if (!nextOpen) {
          setContextTargetId(null);
          restoreFocus();
        }
      };
      const onViewportChange = () => {
        if (isOpenRef.current) {
          closeMenu(false);
        }
      };
      const onOutsidePointerDown = (event: Event) => {
        if (!nativePopover && isOpenRef.current && !isEventInside(event, el)) {
          closeMenu(false);
        }
      };

      if (nativePopover) {
        el.addEventListener('toggle', onToggle);
      }
      window.addEventListener('resize', onViewportChange);
      window.addEventListener('scroll', onViewportChange, true);
      if (!nativePopover) {
        document.addEventListener('pointerdown', onOutsidePointerDown, true);
      }

      return () => {
        if (nativePopover) {
          el.removeEventListener('toggle', onToggle);
        }
        window.removeEventListener('resize', onViewportChange);
        window.removeEventListener('scroll', onViewportChange, true);
        if (!nativePopover) {
          document.removeEventListener('pointerdown', onOutsidePointerDown, true);
        }
      };
    },
    [closeMenu, nativePopover, restoreFocus]
  );

  const handleContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>, conditionId: string) => {
      event.preventDefault();
      const active = getDeepActiveElement();
      previousFocusRef.current = active instanceof HTMLElement ? active : null;
      setContextTargetId(conditionId);

      const menu = menuRef.current;
      if (!menu) return;

      lastPointerRef.current = { x: event.clientX, y: event.clientY };
      isOpenRef.current = true;
      if (nativePopover && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch {
          // 既に開いている場合は位置だけ更新
        }
      } else {
        setFallbackOpen(true);
        menu.hidden = false;
      }

      positionMenu(menu, event.clientX, event.clientY);

      const firstItem = getEnabledMenuItems(menu)[0];
      firstItem?.focus();
    },
    [nativePopover, positionMenu]
  );

  // extraMenuItems は contextTargetId 更新後のコミットで DOM に現れるため、
  // 反映直後に高さ込みの再クランプと先頭項目の初期フォーカスを同期する
  const attachExtraItemsRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !isOpenRef.current) {
        return;
      }
      const menu = menuRef.current;
      if (!menu) {
        return;
      }
      const pointer = lastPointerRef.current;
      if (pointer) {
        positionMenu(menu, pointer.x, pointer.y);
      }
      const firstItem = getEnabledMenuItems(menu)[0];
      if (firstItem && getDeepActiveElement() !== firstItem) {
        firstItem.focus();
      }
    },
    [positionMenu]
  );

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = getEnabledMenuItems(menuRef.current);
    if (items.length === 0) return;

    const current = getDeepActiveElement();
    const currentIndex = items.findIndex((item) => item === current);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = items[(currentIndex + 1) % items.length];
      next?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = items[(currentIndex - 1 + items.length) % items.length];
      prev?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = conditions.findIndex((c) => c.id === active.id);
    const newIndex = conditions.findIndex((c) => c.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    onReorder(arrayMove([...conditions], oldIndex, newIndex));
  };

  const resolveContextTarget = (): T | undefined =>
    contextTargetId ? conditions.find((c) => c.id === contextTargetId) : undefined;

  const runAction = (action: ((target: T) => void | Promise<void>) | undefined) => {
    const target = resolveContextTarget();
    closeMenu(true);
    if (!target || !action) return;
    try {
      void Promise.resolve(action(target)).catch(() => {});
    } catch {
      // 呼び出し側で通知済みのため握りつぶす
    }
  };

  const canDelete = conditions.length > 1;
  const contextTarget = resolveContextTarget();
  const hasExtraMenuItems = Boolean(extraMenuItems && extraMenuItems.length > 0 && contextTarget);
  const menuItemClass =
    'flex w-full cursor-pointer items-center gap-2.5 border-0 border-r-2 border-r-transparent bg-transparent px-4 py-2.75 text-left text-sm text-fg-body transition-[background-color,color,border-color] duration-150 hover:enabled:border-r-primary hover:enabled:bg-primary-wash hover:enabled:text-primary active:enabled:bg-primary-wash-active focus-visible:outline-none focus-visible:border-r-primary focus-visible:bg-primary-wash focus-visible:text-primary disabled:cursor-not-allowed disabled:opacity-45';
  const destructiveMenuItemClass =
    'flex w-full cursor-pointer items-center gap-2.5 border-0 border-r-2 border-r-transparent bg-transparent px-4 py-2.75 text-left text-sm text-destructive-fg-soft transition-[background-color,color,border-color] duration-150 hover:enabled:border-r-destructive hover:enabled:bg-destructive-wash focus-visible:outline-none focus-visible:border-r-destructive focus-visible:bg-destructive-wash disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <>
      <ConfigSidebar appendLabel={labels.appendButton} onAppend={onAppend}>
        {showCommonTab && (
          <ConfigSidebarCommonItem
            active={selectedId === null}
            label={labels.commonTab}
            onClick={() => onSelect(null)}
          />
        )}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis]}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={conditions.map((c) => c.id)}
            strategy={verticalListSortingStrategy}
          >
            {conditions.map((condition, index) => (
              <SortableSidebarRow
                key={condition.id}
                condition={condition}
                index={index}
                active={selectedId === condition.id}
                dragHandleLabel={labels.dragHandle}
                renderLabel={renderLabel}
                onSelect={() => onSelect(condition)}
                onContextMenu={handleContextMenu}
              />
            ))}
          </SortableContext>
        </DndContext>
      </ConfigSidebar>

      <div
        ref={attachMenuRef}
        popover={nativePopover ? 'auto' : undefined}
        hidden={nativePopover ? undefined : !fallbackOpen}
        role='menu'
        onKeyDown={handleMenuKeyDown}
        className='rb-popover-menu'
      >
        {onCopy && (
          <button
            type='button'
            role='menuitem'
            onClick={() => runAction(onCopy)}
            className={menuItemClass}
          >
            <Copy className='size-4.5 shrink-0' strokeWidth={1.5} />
            <span>{labels.contextCopy}</span>
          </button>
        )}
        {onPaste && (
          <button
            type='button'
            role='menuitem'
            onClick={() => runAction(onPaste)}
            className={menuItemClass}
          >
            <ClipboardPaste className='size-4.5 shrink-0' strokeWidth={1.5} />
            <span>{labels.contextPaste}</span>
          </button>
        )}
        {hasExtraMenuItems && contextTarget && (
          <div key={contextTarget.id} ref={attachExtraItemsRef}>
            {(onCopy || onPaste) && <hr className='my-1.5 h-px border-0 bg-hairline' />}
            {extraMenuItems?.map((item) => {
              const itemDisabled = item.disabled?.(contextTarget) ?? false;
              const itemIcon = item.icon?.(contextTarget);
              return (
                <button
                  key={item.id}
                  type='button'
                  role='menuitem'
                  disabled={itemDisabled}
                  onClick={() => !itemDisabled && runAction(item.onSelect)}
                  className={item.tone === 'destructive' ? destructiveMenuItemClass : menuItemClass}
                >
                  {itemIcon && (
                    <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
                      {itemIcon}
                    </span>
                  )}
                  <span>{item.label(contextTarget)}</span>
                </button>
              );
            })}
          </div>
        )}
        {(onCopy || onPaste || hasExtraMenuItems) && (
          <hr className='my-1.5 h-px border-0 bg-hairline' />
        )}
        <button
          type='button'
          role='menuitem'
          disabled={!canDelete}
          onClick={() => canDelete && runAction((target) => onDelete(target.id))}
          className={destructiveMenuItemClass}
        >
          <Trash2 className='size-4.5 shrink-0' strokeWidth={1.5} />
          <span>{labels.contextDelete}</span>
        </button>
      </div>
    </>
  );
}
