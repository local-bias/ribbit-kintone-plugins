import { isEventInside } from '@repo/shadow-dom/runtime';
import { type ReactNode, useCallback, useId, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { Button, type ButtonSize, type ButtonVariant } from '../button';

const POPOVER_WIDTH = {
  sm: 'w-(--rb-popover-w-sm)',
  md: 'w-(--rb-popover-w-md)',
  lg: 'w-(--rb-popover-w-lg)',
  auto: 'w-auto',
} as const;

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

export interface PopoverControls {
  close: () => void;
}

export interface PopoverProps {
  /** トリガーボタンの表示内容 */
  triggerLabel: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerStartIcon?: ReactNode;
  triggerEndIcon?: ReactNode;
  triggerAriaLabel?: string;
  /** フィルタ適用中など、トリガーがアクティブ状態にあることを示す */
  active?: boolean;
  disabled?: boolean;
  align?: 'start' | 'end';
  width?: keyof typeof POPOVER_WIDTH;
  panelAriaLabel?: string;
  children: ReactNode | ((controls: PopoverControls) => ReactNode);
}

/**
 * HTML 標準 Popover API（`popover="auto"`）ベースの汎用フローティングパネル。
 *
 * - フィルタパネルや補助設定など、メニュー以外のフォーム要素を含むポップオーバーに使用する。
 * - Shadow Root 内からそのまま Top Layer へ描画され、z-index や overflow による見切れを防ぐ。
 */
export function Popover({
  triggerLabel,
  triggerVariant,
  triggerSize = 'sm',
  triggerStartIcon,
  triggerEndIcon,
  triggerAriaLabel,
  active = false,
  disabled = false,
  align = 'start',
  width = 'md',
  panelAriaLabel,
  children,
}: PopoverProps) {
  const panelId = useId();
  const nativePopover = supportsNativePopover();
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerWrapRef = useRef<HTMLSpanElement | null>(null);

  const resolvedVariant: ButtonVariant = triggerVariant ?? (active ? 'primary-outline' : 'outline');

  const positionPanel = useCallback(
    (panel: HTMLDivElement) => {
      const triggerWrap = triggerWrapRef.current;
      if (!triggerWrap) {
        return;
      }
      const triggerRect = triggerWrap.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const panelWidth = panelRect.width > 0 ? panelRect.width : 300;
      const panelHeight = panelRect.height > 0 ? panelRect.height : 200;
      const rawLeft = align === 'end' ? triggerRect.right - panelWidth : triggerRect.left;
      const clampedLeft = Math.min(
        Math.max(12, rawLeft),
        Math.max(12, window.innerWidth - panelWidth - 12)
      );
      const fitsBelow = triggerRect.bottom + 6 + panelHeight <= window.innerHeight - 12;
      const top =
        !fitsBelow && triggerRect.top > panelHeight + 12
          ? Math.max(12, triggerRect.top - panelHeight - 6)
          : Math.min(triggerRect.bottom + 6, Math.max(12, window.innerHeight - panelHeight - 12));

      panel.style.left = `${clampedLeft}px`;
      panel.style.top = `${top}px`;
    },
    [align]
  );

  const close = useCallback(() => {
    const panel = panelRef.current;
    if (nativePopover && panel && typeof panel.hidePopover === 'function') {
      try {
        panel.hidePopover();
      } catch {
        // すでに閉じている場合は無視
      }
    }
    openRef.current = false;
    setOpen(false);
  }, [nativePopover]);

  const attachPanelRef = useCallback(
    (el: HTMLDivElement | null) => {
      panelRef.current = el;
      if (!el) {
        return;
      }
      const rootNode = el.getRootNode();
      const shadowRoot = rootNode instanceof ShadowRoot ? rootNode : null;
      const onViewportChange = () => {
        if (openRef.current) {
          positionPanel(el);
        }
      };
      const onToggle = (event: Event) => {
        const nextOpen = (event as ToggleEvent).newState === 'open';
        openRef.current = nextOpen;
        setOpen(nextOpen);
        if (nextOpen) {
          positionPanel(el);
        }
      };
      const onOutsidePointerDown = (event: Event) => {
        if (
          !nativePopover &&
          openRef.current &&
          !isEventInside(event, el) &&
          !isEventInside(event, triggerWrapRef.current)
        ) {
          openRef.current = false;
          setOpen(false);
        }
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (!nativePopover && openRef.current && event.key === 'Escape') {
          openRef.current = false;
          setOpen(false);
        }
      };

      window.addEventListener('resize', onViewportChange);
      window.addEventListener('scroll', onViewportChange, true);
      shadowRoot?.addEventListener('scroll', onViewportChange, true);
      if (nativePopover) {
        el.addEventListener('toggle', onToggle);
      } else {
        document.addEventListener('pointerdown', onOutsidePointerDown, true);
        document.addEventListener('keydown', onKeyDown);
      }
      return () => {
        window.removeEventListener('resize', onViewportChange);
        window.removeEventListener('scroll', onViewportChange, true);
        shadowRoot?.removeEventListener('scroll', onViewportChange, true);
        if (nativePopover) {
          el.removeEventListener('toggle', onToggle);
        } else {
          document.removeEventListener('pointerdown', onOutsidePointerDown, true);
          document.removeEventListener('keydown', onKeyDown);
        }
      };
    },
    [nativePopover, positionPanel]
  );

  const handleFallbackToggle = () => {
    if (disabled || nativePopover) {
      return;
    }
    const next = !openRef.current;
    openRef.current = next;
    if (next && panelRef.current) {
      panelRef.current.hidden = false;
      positionPanel(panelRef.current);
    }
    setOpen(next);
  };

  return (
    <>
      <span ref={triggerWrapRef} className='inline-flex'>
        <Button
          variant={resolvedVariant}
          size={triggerSize}
          disabled={disabled}
          startIcon={triggerStartIcon}
          endIcon={triggerEndIcon}
          popoverTarget={nativePopover ? panelId : undefined}
          aria-haspopup='dialog'
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={triggerAriaLabel}
          onClick={nativePopover ? undefined : handleFallbackToggle}
        >
          {triggerLabel}
        </Button>
      </span>
      <div
        id={panelId}
        ref={attachPanelRef}
        popover={nativePopover ? 'auto' : undefined}
        hidden={nativePopover ? undefined : !open}
        role='dialog'
        aria-label={panelAriaLabel}
        className={cn('rb-popover-panel', POPOVER_WIDTH[width])}
      >
        {typeof children === 'function' ? children({ close }) : children}
      </div>
    </>
  );
}
