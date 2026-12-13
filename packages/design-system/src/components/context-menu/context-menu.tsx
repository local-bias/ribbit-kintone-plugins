import { getDeepActiveElement } from '@repo/shadow-dom/runtime';
import { ChevronRight } from 'lucide-react';
import {
  Children,
  cloneElement,
  createContext,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type MouseEventHandler,
  type PointerEvent,
  type PointerEventHandler,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefCallback,
  type RefObject,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type WheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { getNextMenuIndex } from './navigation';
import { type Point, placeAtPoint, placeBeside } from './position';

const LONG_PRESS_DELAY_MS = 700;
const SUB_CLOSE_DELAY_MS = 150;
const ITEM_SELECT_EVENT = 'rb-context-menu.select';

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

function showManualPopover(el: HTMLElement): void {
  if (!supportsNativePopover()) {
    return;
  }
  try {
    if (!el.matches(':popover-open')) {
      el.showPopover();
    }
  } catch {
    // 非対応環境では fixed 配置へフォールバック
  }
}

function hideManualPopover(el: HTMLElement): void {
  if (!supportsNativePopover()) {
    return;
  }
  try {
    if (el.matches(':popover-open')) {
      el.hidePopover();
    }
  } catch {
    // すでに閉じている場合は無視
  }
}

function getActiveElementIn(node: Node): Element | null {
  const root = node.getRootNode();
  return root instanceof Document || root instanceof ShadowRoot ? root.activeElement : null;
}

function getMenuItems(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter(
    (item) =>
      item.getAttribute('aria-disabled') !== 'true' && item.closest('[role="menu"]') === panel
  );
}

interface RootContextValue {
  point: Point | null;
  open: (point: Point) => void;
  close: () => void;
}

interface OpenSubState {
  id: string;
  focusFirst: boolean;
}

interface PanelContextValue {
  openSub: OpenSubState | null;
  setOpenSub: (next: OpenSubState | null) => void;
  scheduleCloseSub: () => void;
  cancelCloseSub: () => void;
  focusPanel: () => void;
}

interface SubContextValue {
  contentId: string;
  isOpen: boolean;
  focusFirst: boolean;
  triggerRef: RefObject<HTMLDivElement | null>;
  open: (focusFirst: boolean) => void;
  close: () => void;
}

const RootContext = createContext<RootContextValue | null>(null);
const LayerContext = createContext<HTMLElement | null>(null);
const PanelContext = createContext<PanelContextValue | null>(null);
const SubContext = createContext<SubContextValue | null>(null);

function useRootContext(): RootContextValue {
  const ctx = useContext(RootContext);
  if (!ctx) {
    throw new Error('ContextMenu の各要素は ContextMenu.Root の内側で使用してください');
  }
  return ctx;
}

function usePanelContext(): PanelContextValue {
  const ctx = useContext(PanelContext);
  if (!ctx) {
    throw new Error('ContextMenu の項目は ContextMenu.Content の内側で使用してください');
  }
  return ctx;
}

function useSubContext(): SubContextValue {
  const ctx = useContext(SubContext);
  if (!ctx) {
    throw new Error(
      'ContextMenu.SubTrigger / SubContent は ContextMenu.Sub の内側で使用してください'
    );
  }
  return ctx;
}

/**
 * HTML 標準 Popover API（`popover="manual"`）ベースの Shadow Root 対応右クリックメニュー。
 *
 * - Top Layer へ描画するため、kintone 側の overflow や z-index の影響を受けない。
 * - Shadow Root 内のフォーカス保存・復元、キーボード操作（矢印・Home/End・Esc・サブメニュー展開）に対応する。
 */
export function ContextMenuRoot({ children }: { children: ReactNode }) {
  const [point, setPoint] = useState<Point | null>(null);
  const open = useCallback((next: Point) => setPoint(next), []);
  const close = useCallback(() => setPoint(null), []);
  const value = useMemo(() => ({ point, open, close }), [point, open, close]);
  return <RootContext.Provider value={value}>{children}</RootContext.Provider>;
}

interface TriggerChildProps {
  ref?: Ref<unknown>;
  onContextMenu?: MouseEventHandler;
  onPointerDown?: PointerEventHandler;
  onPointerMove?: PointerEventHandler;
  onPointerUp?: PointerEventHandler;
  onPointerCancel?: PointerEventHandler;
}

export interface ContextMenuTriggerProps {
  /** 右クリック（タッチ長押し）でメニューを開く単一の子要素 */
  children: ReactElement;
  disabled?: boolean;
}

export function ContextMenuTrigger({ children, disabled = false }: ContextMenuTriggerProps) {
  const { open } = useRootContext();
  const longPressTimerRef = useRef<number | undefined>(undefined);
  const child = Children.only(children) as ReactElement<TriggerChildProps>;
  const childProps = child.props;
  const childRef = childProps.ref;

  const clearLongPress = useCallback(() => {
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = undefined;
  }, []);

  const composedRef = useCallback(
    (node: unknown) => {
      let childCleanup: void | (() => void);
      if (typeof childRef === 'function') {
        childCleanup = childRef(node) ?? undefined;
      } else if (childRef && typeof childRef === 'object' && 'current' in childRef) {
        (childRef as { current: unknown }).current = node;
      }
      return () => {
        clearLongPress();
        if (typeof childCleanup === 'function') {
          childCleanup();
        } else if (childRef && typeof childRef === 'object' && 'current' in childRef) {
          (childRef as { current: unknown }).current = null;
        }
      };
    },
    [childRef, clearLongPress]
  );

  const cancelLongPressOnTouch = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      clearLongPress();
    }
  };

  return cloneElement(child, {
    ref: composedRef,
    onContextMenu: (event: MouseEvent) => {
      childProps.onContextMenu?.(event);
      if (disabled || event.defaultPrevented) {
        return;
      }
      clearLongPress();
      event.preventDefault();
      open({ x: event.clientX, y: event.clientY });
    },
    onPointerDown: (event: PointerEvent) => {
      childProps.onPointerDown?.(event);
      if (disabled || event.defaultPrevented || event.pointerType === 'mouse') {
        return;
      }
      clearLongPress();
      const targetPoint = { x: event.clientX, y: event.clientY };
      longPressTimerRef.current = window.setTimeout(() => open(targetPoint), LONG_PRESS_DELAY_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      childProps.onPointerMove?.(event);
      cancelLongPressOnTouch(event);
    },
    onPointerUp: (event: PointerEvent) => {
      childProps.onPointerUp?.(event);
      cancelLongPressOnTouch(event);
    },
    onPointerCancel: (event: PointerEvent) => {
      childProps.onPointerCancel?.(event);
      cancelLongPressOnTouch(event);
    },
  });
}

interface MenuPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'style'> {
  panelRef?: RefCallback<HTMLDivElement>;
  closeSelf?: () => void;
}

function MenuPanel({ children, panelRef, closeSelf, onKeyDown, ...rest }: MenuPanelProps) {
  const { close } = useRootContext();
  const [openSub, setOpenSub] = useState<OpenSubState | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const closeSubTimerRef = useRef<number | undefined>(undefined);

  const cancelCloseSub = useCallback(() => {
    window.clearTimeout(closeSubTimerRef.current);
    closeSubTimerRef.current = undefined;
  }, []);

  const setRefs = useCallback(
    (element: HTMLDivElement | null) => {
      elementRef.current = element;
      const cleanup = panelRef?.(element);
      return () => {
        cancelCloseSub();
        if (typeof cleanup === 'function') {
          cleanup();
        }
      };
    },
    [panelRef, cancelCloseSub]
  );

  const focusPanel = useCallback(() => {
    elementRef.current?.focus({ preventScroll: true });
  }, []);

  const scheduleCloseSub = useCallback(() => {
    if (closeSubTimerRef.current !== undefined) {
      return;
    }
    closeSubTimerRef.current = window.setTimeout(() => {
      closeSubTimerRef.current = undefined;
      setOpenSub(null);
    }, SUB_CLOSE_DELAY_MS);
  }, []);

  const changeOpenSub = useCallback(
    (next: OpenSubState | null) => {
      cancelCloseSub();
      setOpenSub(next);
    },
    [cancelCloseSub]
  );

  const panelContext = useMemo(
    () => ({
      openSub,
      setOpenSub: changeOpenSub,
      scheduleCloseSub,
      cancelCloseSub,
      focusPanel,
    }),
    [openSub, changeOpenSub, scheduleCloseSub, cancelCloseSub, focusPanel]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // kintone 本体のショートカット誤発火を防ぐ
    event.stopPropagation();
    onKeyDown?.(event);
    const panel = event.currentTarget;
    if (
      event.defaultPrevented ||
      !(event.target instanceof Element) ||
      event.target.closest('[role="menu"]') !== panel
    ) {
      return;
    }
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close();
        return;
      case 'Tab':
        event.preventDefault();
        return;
      case 'ArrowLeft':
        if (closeSelf) {
          event.preventDefault();
          closeSelf();
        }
        return;
    }
    const items = getMenuItems(panel);
    const active = getActiveElementIn(panel);
    const current = active instanceof HTMLElement ? items.indexOf(active) : -1;
    const next = getNextMenuIndex(current, items.length, event.key);
    if (next === null) {
      return;
    }
    event.preventDefault();
    const nextItem = items[next];
    nextItem?.focus();
    if (openSub && nextItem?.getAttribute('aria-expanded') !== 'true') {
      changeOpenSub(null);
    }
  };

  return (
    <PanelContext.Provider value={panelContext}>
      <div
        ref={setRefs}
        role='menu'
        aria-orientation='vertical'
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className='rb-context-menu-panel'
        {...rest}
      >
        {children}
      </div>
    </PanelContext.Provider>
  );
}

export interface ContextMenuContentProps {
  'aria-label'?: string;
  children: ReactNode;
}

export function ContextMenuContent({ 'aria-label': ariaLabel, children }: ContextMenuContentProps) {
  const { point, close } = useRootContext();
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const isPressStartedOnLayerRef = useRef(false);
  const nativePopover = supportsNativePopover();

  const showLayer = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || !point) {
        return;
      }
      const previouslyFocused = getDeepActiveElement(element.ownerDocument);
      showManualPopover(element);
      setLayer(element);

      const panel = element.firstElementChild;
      if (panel instanceof HTMLElement) {
        const position = placeAtPoint(
          point,
          { width: panel.offsetWidth || 200, height: panel.offsetHeight || 160 },
          {
            width: element.clientWidth || window.innerWidth,
            height: element.clientHeight || window.innerHeight,
          }
        );
        panel.style.left = `${position.x}px`;
        panel.style.top = `${position.y}px`;
        panel.focus({ preventScroll: true });
      }

      const view = element.ownerDocument.defaultView;
      view?.addEventListener('resize', close);

      return () => {
        view?.removeEventListener('resize', close);
        hideManualPopover(element);
        setLayer(null);
        // onSelect で別要素へフォーカスを移した場合は奪い戻さない
        const currentFocus = getDeepActiveElement(element.ownerDocument);
        const shouldRestoreFocus =
          currentFocus === null ||
          currentFocus === element.ownerDocument.body ||
          element.contains(currentFocus);
        if (
          shouldRestoreFocus &&
          previouslyFocused instanceof HTMLElement &&
          previouslyFocused.isConnected
        ) {
          previouslyFocused.focus({ preventScroll: true });
        }
      };
    },
    [point, close]
  );

  if (!point) {
    return null;
  }

  const handleLayerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    isPressStartedOnLayerRef.current = event.target === event.currentTarget;
  };
  const handleLayerClick = (event: MouseEvent<HTMLDivElement>) => {
    const startedOnLayer = isPressStartedOnLayerRef.current;
    isPressStartedOnLayerRef.current = false;
    if (startedOnLayer && event.target === event.currentTarget) {
      close();
    }
  };
  const handleLayerWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      close();
    }
  };
  const handleLayerContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.target === event.currentTarget) {
      close();
    }
  };

  return (
    <LayerContext.Provider value={layer}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Top Layer 背景クリックで閉じるための透明レイヤー */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Esc キーは内部の MenuPanel の onKeyDown で処理する */}
      <div
        ref={showLayer}
        popover={nativePopover ? 'manual' : undefined}
        onPointerDown={handleLayerPointerDown}
        onClick={handleLayerClick}
        onContextMenu={handleLayerContextMenu}
        onWheel={handleLayerWheel}
        className='rb-context-menu-layer'
      >
        <MenuPanel aria-label={ariaLabel}>{children}</MenuPanel>
      </div>
    </LayerContext.Provider>
  );
}

interface MenuItemBaseProps {
  ref?: Ref<HTMLDivElement>;
  icon?: ReactNode;
  endIcon?: ReactNode;
  tone?: 'default' | 'destructive';
  disabled?: boolean;
  onActivate: () => void;
  onPointerHighlight?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  'aria-haspopup'?: 'menu';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  children: ReactNode;
}

function MenuItemBase({
  ref,
  icon,
  endIcon,
  tone = 'default',
  disabled = false,
  onActivate,
  onPointerHighlight,
  onKeyDown,
  'aria-haspopup': ariaHasPopup,
  'aria-expanded': ariaExpanded,
  'aria-controls': ariaControls,
  children,
}: MenuItemBaseProps) {
  const panel = usePanelContext();
  const [highlighted, setHighlighted] = useState(false);

  return (
    <div
      ref={ref}
      role='menuitem'
      tabIndex={disabled ? undefined : -1}
      aria-disabled={disabled || undefined}
      aria-haspopup={ariaHasPopup}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      data-disabled={disabled ? '' : undefined}
      data-highlighted={highlighted ? '' : undefined}
      onFocus={() => setHighlighted(true)}
      onBlur={() => setHighlighted(false)}
      onPointerMove={(event) => {
        if (disabled || event.pointerType !== 'mouse') {
          return;
        }
        const item = event.currentTarget;
        if (getActiveElementIn(item) !== item) {
          item.focus({ preventScroll: true });
        }
        if (onPointerHighlight) {
          onPointerHighlight();
        } else if (panel.openSub) {
          panel.scheduleCloseSub();
        }
      }}
      onPointerLeave={(event) => {
        if (!disabled && event.pointerType === 'mouse') {
          panel.focusPanel();
        }
      }}
      onClick={(event) => {
        if (!disabled && !event.defaultPrevented) {
          onActivate();
        }
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (disabled || event.defaultPrevented) {
          return;
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onActivate();
        }
      }}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2.5 border-0 border-r-2 border-r-transparent bg-transparent px-4 py-2 text-left text-sm leading-5 select-none outline-none',
        'transition-[background-color,color,border-color] duration-150 ease-[var(--rb-ease)]',
        disabled && 'cursor-not-allowed opacity-45',
        tone === 'destructive'
          ? 'text-destructive-fg-soft data-[highlighted]:border-r-destructive data-[highlighted]:bg-destructive-wash'
          : 'text-fg-body data-[highlighted]:border-r-primary data-[highlighted]:bg-primary-wash data-[highlighted]:text-primary'
      )}
    >
      {icon && (
        <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
          {icon}
        </span>
      )}
      <span className='min-w-0 flex-1 truncate'>{children}</span>
      {endIcon && (
        <span className='inline-flex shrink-0 items-center text-fg-subtle' aria-hidden='true'>
          {endIcon}
        </span>
      )}
    </div>
  );
}

export interface ContextMenuItemProps {
  icon?: ReactNode;
  tone?: 'default' | 'destructive';
  disabled?: boolean;
  /** 項目を選んだときに呼ばれる。`event.preventDefault()` を呼ぶとメニューを閉じない */
  onSelect?: (event: Event) => void;
  children: ReactNode;
}

export function ContextMenuItem({
  icon,
  tone = 'default',
  disabled = false,
  onSelect,
  children,
}: ContextMenuItemProps) {
  const { close } = useRootContext();

  const handleActivate = () => {
    const event = new Event(ITEM_SELECT_EVENT, { cancelable: true });
    onSelect?.(event);
    if (!event.defaultPrevented) {
      close();
    }
  };

  return (
    <MenuItemBase icon={icon} tone={tone} disabled={disabled} onActivate={handleActivate}>
      {children}
    </MenuItemBase>
  );
}

export function ContextMenuSeparator() {
  return <hr className='my-1.5 h-px border-0 bg-hairline' />;
}

export function ContextMenuSub({ children }: { children: ReactNode }) {
  const panel = usePanelContext();
  const id = useId();
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const isOpen = panel.openSub?.id === id;
  const focusFirst = isOpen && (panel.openSub?.focusFirst ?? false);
  const { setOpenSub } = panel;

  const value = useMemo(
    () => ({
      contentId: `${id}-content`,
      isOpen,
      focusFirst,
      triggerRef,
      open: (shouldFocusFirst: boolean) => setOpenSub({ id, focusFirst: shouldFocusFirst }),
      close: () => {
        setOpenSub(null);
        triggerRef.current?.focus({ preventScroll: true });
      },
    }),
    [id, isOpen, focusFirst, setOpenSub]
  );

  return <SubContext.Provider value={value}>{children}</SubContext.Provider>;
}

export interface ContextMenuSubTriggerProps {
  icon?: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}

export function ContextMenuSubTrigger({
  icon,
  disabled = false,
  children,
}: ContextMenuSubTriggerProps) {
  const sub = useSubContext();
  const parentPanel = usePanelContext();

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!event.defaultPrevented && event.key === 'ArrowRight') {
      event.preventDefault();
      sub.open(true);
    }
  };

  return (
    <MenuItemBase
      ref={sub.triggerRef}
      icon={icon}
      endIcon={<ChevronRight className='size-3.5' strokeWidth={1.75} />}
      disabled={disabled}
      aria-haspopup='menu'
      aria-expanded={sub.isOpen}
      aria-controls={sub.isOpen ? sub.contentId : undefined}
      onActivate={() => sub.open(true)}
      onPointerHighlight={() => {
        if (sub.isOpen) {
          parentPanel.cancelCloseSub();
        } else {
          sub.open(false);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      {children}
    </MenuItemBase>
  );
}

export interface ContextMenuSubContentProps {
  sideOffset?: number;
  alignOffset?: number;
  children: ReactNode;
}

export function ContextMenuSubContent({
  sideOffset = 2,
  alignOffset = -6,
  children,
}: ContextMenuSubContentProps) {
  const sub = useSubContext();
  const parentPanel = usePanelContext();
  const layer = useContext(LayerContext);
  const { triggerRef, focusFirst } = sub;

  const placeAndFocus = useCallback(
    (panel: HTMLDivElement | null) => {
      if (!panel || !layer) {
        return;
      }
      const anchor = triggerRef.current;
      if (anchor) {
        const position = placeBeside(
          anchor.getBoundingClientRect(),
          { width: panel.offsetWidth || 180, height: panel.offsetHeight || 120 },
          {
            width: layer.clientWidth || window.innerWidth,
            height: layer.clientHeight || window.innerHeight,
          },
          { sideOffset, alignOffset }
        );
        panel.style.left = `${position.x}px`;
        panel.style.top = `${position.y}px`;
      }
      if (focusFirst) {
        getMenuItems(panel)[0]?.focus({ preventScroll: true });
      }
    },
    [layer, triggerRef, focusFirst, sideOffset, alignOffset]
  );

  if (!sub.isOpen || !layer) {
    return null;
  }

  return createPortal(
    <MenuPanel
      id={sub.contentId}
      panelRef={placeAndFocus}
      closeSelf={sub.close}
      onPointerEnter={() => parentPanel.cancelCloseSub()}
    >
      {children}
    </MenuPanel>,
    layer
  );
}

export const ContextMenu = {
  Root: ContextMenuRoot,
  Trigger: ContextMenuTrigger,
  Content: ContextMenuContent,
  Item: ContextMenuItem,
  Separator: ContextMenuSeparator,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
} as const;
