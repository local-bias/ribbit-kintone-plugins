import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
} from 'react';
import { cn } from '../../lib/cn';
import { Button, type ButtonSize, type ButtonVariant, IconButton } from '../button';
import { Tooltip, type TooltipPlacement } from '../tooltip';

interface PopoverMenuContextValue {
  close: () => void;
}

const PopoverMenuContext = createContext<PopoverMenuContextValue | null>(null);

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

export interface PopoverMenuProps {
  /** トリガーボタンの表示ラベル（`triggerIcon` のみ指定時はアイコン専用ボタンとして描画） */
  triggerLabel?: ReactNode;
  /** アイコン専用トリガーにする場合のアイコン（`triggerAriaLabel` と併用する） */
  triggerIcon?: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerEndIcon?: ReactNode;
  triggerAriaLabel?: string;
  /** トリガーホバー・フォーカス時のツールチップ（メニュー展開中は自動で抑止する） */
  triggerTooltip?: ReactNode;
  triggerTooltipPlacement?: TooltipPlacement;
  disabled?: boolean;
  align?: 'start' | 'end';
  children: ReactNode;
}

/**
 * HTML 標準 Popover API（`popover="auto"`）ベースの Top Layer メニュー。
 *
 * - トリガーへ `popoverTarget` を紐付けることで、light-dismiss と競合せず再クリックで確実に閉じる。
 * - メニュー展開後（`toggle` イベント発火時）に実測サイズを取得して位置を計算する。
 * - Popover API 非対応環境（happy-dom 等）では `hidden` ベースのフォールバック開閉を提供する。
 */
export function PopoverMenu({
  triggerLabel,
  triggerIcon,
  triggerVariant = 'ghost',
  triggerSize = 'md',
  triggerEndIcon,
  triggerAriaLabel,
  triggerTooltip,
  triggerTooltipPlacement = 'top',
  disabled = false,
  align = 'end',
  children,
}: PopoverMenuProps) {
  const menuId = useId();
  const nativePopover = supportsNativePopover();
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerWrapRef = useRef<HTMLSpanElement | null>(null);

  const positionMenu = useCallback(
    (menu: HTMLDivElement) => {
      const triggerWrap = triggerWrapRef.current;
      if (!triggerWrap) {
        return;
      }
      const triggerRect = triggerWrap.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      const menuWidth = menuRect.width > 0 ? menuRect.width : 220;
      const menuHeight = menuRect.height > 0 ? menuRect.height : 160;
      const rawLeft = align === 'end' ? triggerRect.right - menuWidth : triggerRect.left;
      const clampedLeft = Math.min(
        Math.max(12, rawLeft),
        Math.max(12, window.innerWidth - menuWidth - 12)
      );
      const fitsBelow = triggerRect.bottom + 6 + menuHeight <= window.innerHeight - 12;
      const top =
        !fitsBelow && triggerRect.top > menuHeight + 12
          ? Math.max(12, triggerRect.top - menuHeight - 6)
          : Math.min(triggerRect.bottom + 6, Math.max(12, window.innerHeight - menuHeight - 12));

      menu.style.left = `${clampedLeft}px`;
      menu.style.top = `${top}px`;
    },
    [align]
  );

  const attachMenuRef = useCallback(
    (el: HTMLDivElement | null) => {
      menuRef.current = el;
      if (!el) {
        return;
      }
      const rootNode = el.getRootNode();
      const keyTarget: EventTarget = rootNode instanceof ShadowRoot ? rootNode : document;
      const onToggle = (event: Event) => {
        const nextOpen = (event as ToggleEvent).newState === 'open';
        openRef.current = nextOpen;
        setOpen(nextOpen);
        if (nextOpen) {
          positionMenu(el);
        }
      };
      const onKeyDown = (event: Event) => {
        const keyEvent = event as KeyboardEvent;
        if (!openRef.current || keyEvent.key !== 'Escape') {
          return;
        }
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        if (nativePopover && typeof el.hidePopover === 'function') {
          try {
            el.hidePopover();
          } catch {
            // すでに閉じている場合は無視
          }
        }
        openRef.current = false;
        setOpen(false);
      };
      if (nativePopover) {
        el.addEventListener('toggle', onToggle);
      }
      keyTarget.addEventListener('keydown', onKeyDown, true);
      return () => {
        if (nativePopover) {
          el.removeEventListener('toggle', onToggle);
        }
        keyTarget.removeEventListener('keydown', onKeyDown, true);
      };
    },
    [nativePopover, positionMenu]
  );

  const close = useCallback(() => {
    const menu = menuRef.current;
    if (nativePopover && menu && typeof menu.hidePopover === 'function') {
      try {
        menu.hidePopover();
      } catch {
        // すでに閉じている場合は無視
      }
    }
    openRef.current = false;
    setOpen(false);
  }, [nativePopover]);

  const handleFallbackToggle = () => {
    if (disabled || nativePopover) {
      return;
    }
    const next = !openRef.current;
    openRef.current = next;
    if (next && menuRef.current) {
      menuRef.current.hidden = false;
      positionMenu(menuRef.current);
    }
    setOpen(next);
  };

  const triggerElement =
    triggerIcon && triggerLabel === undefined ? (
      <IconButton
        size={triggerSize === 'sm' ? 'sm' : 'md'}
        disabled={disabled}
        popoverTarget={nativePopover ? menuId : undefined}
        aria-haspopup='menu'
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={triggerAriaLabel ?? 'メニューを開く'}
        onClick={nativePopover ? undefined : handleFallbackToggle}
      >
        {triggerIcon}
      </IconButton>
    ) : (
      <Button
        variant={triggerVariant}
        size={triggerSize}
        disabled={disabled}
        startIcon={triggerIcon}
        endIcon={triggerEndIcon}
        popoverTarget={nativePopover ? menuId : undefined}
        aria-haspopup='menu'
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={triggerAriaLabel}
        onClick={nativePopover ? undefined : handleFallbackToggle}
      >
        {triggerLabel}
      </Button>
    );

  return (
    <PopoverMenuContext.Provider value={{ close }}>
      <span ref={triggerWrapRef} className='inline-flex'>
        {triggerTooltip !== undefined ? (
          <Tooltip content={triggerTooltip} placement={triggerTooltipPlacement} disabled={open}>
            {triggerElement}
          </Tooltip>
        ) : (
          triggerElement
        )}
      </span>
      <div
        id={menuId}
        ref={attachMenuRef}
        popover={nativePopover ? 'auto' : undefined}
        hidden={nativePopover ? undefined : !open}
        role='menu'
        aria-label={triggerAriaLabel}
        className='rb-popover-menu'
      >
        {children}
      </div>
    </PopoverMenuContext.Provider>
  );
}

export interface PopoverMenuItemProps {
  icon?: ReactNode;
  tone?: 'default' | 'destructive';
  /** 選択可能な項目として描画する（指定時は `menuitemradio` / `aria-checked` を付与） */
  selected?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  /** 指定時はリンク（`<a role="menuitem">`）として描画する */
  href?: string;
  target?: string;
  rel?: string;
  children: ReactNode;
}

export function PopoverMenuItem({
  icon,
  tone = 'default',
  selected,
  disabled = false,
  onSelect,
  href,
  target,
  rel,
  children,
}: PopoverMenuItemProps) {
  const ctx = useContext(PopoverMenuContext);

  const itemClassName = cn(
    'flex w-full cursor-pointer items-center gap-2.5 border-0 border-r-2 border-r-transparent bg-transparent px-4 py-2.75 text-left text-sm no-underline',
    'transition-[background-color,color,border-color] duration-150 ease-[var(--rb-ease)]',
    'focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45',
    tone === 'destructive'
      ? 'text-destructive-fg-soft hover:border-r-destructive hover:bg-destructive-wash focus-visible:bg-destructive-wash'
      : selected
        ? 'font-medium text-primary hover:border-r-primary hover:bg-primary-wash focus-visible:bg-primary-wash'
        : 'text-fg-body hover:border-r-primary hover:bg-primary-wash hover:text-primary active:bg-primary-wash-active focus-visible:bg-primary-wash focus-visible:text-primary',
    disabled && 'pointer-events-none opacity-45'
  );

  const content = (
    <>
      {icon && (
        <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
          {icon}
        </span>
      )}
      <span className='min-w-0 flex-1'>{children}</span>
    </>
  );

  if (href !== undefined) {
    return (
      <a
        href={disabled ? undefined : href}
        target={target}
        rel={rel}
        role='menuitem'
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (disabled) return;
          ctx?.close();
          onSelect?.();
        }}
        className={itemClassName}
      >
        {content}
      </a>
    );
  }

  const handleClick = () => {
    if (disabled) return;
    ctx?.close();
    onSelect?.();
  };

  if (selected !== undefined) {
    return (
      <button
        type='button'
        role='menuitemradio'
        aria-checked={selected}
        disabled={disabled}
        onClick={handleClick}
        className={itemClassName}
      >
        {content}
      </button>
    );
  }

  return (
    <button
      type='button'
      role='menuitem'
      disabled={disabled}
      onClick={handleClick}
      className={itemClassName}
    >
      {content}
    </button>
  );
}

export function PopoverMenuSeparator() {
  return <hr className='my-1.5 h-px border-0 bg-hairline' />;
}
