import { type ReactNode, useCallback, useId, useRef, useState } from 'react';
import { cn } from '../../lib/cn';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  /** 表示内容。空文字・null・undefined の場合はツールチップを出さずに子要素をそのまま返す */
  content: ReactNode;
  placement?: TooltipPlacement;
  /** トリガーラッパーの追加配置クラス（inline-flex 既定） */
  block?: boolean;
  /** `true` の間はツールチップを抑止しつつラッパー構造と子要素のフォーカスを維持する */
  disabled?: boolean;
  children: ReactNode;
}

const GAP = 8;
const MARGIN = 8;

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

function positionTooltip(
  anchor: HTMLElement,
  tooltip: HTMLDivElement,
  placement: TooltipPlacement
): void {
  const anchorRect = anchor.getBoundingClientRect();
  const tipRect = tooltip.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = tipRect.width > 0 ? tipRect.width : 160;
  const h = tipRect.height > 0 ? tipRect.height : 28;

  const fitsTop = anchorRect.top - GAP - h >= MARGIN;
  const fitsBottom = anchorRect.bottom + GAP + h <= vh - MARGIN;
  const fitsLeft = anchorRect.left - GAP - w >= MARGIN;
  const fitsRight = anchorRect.right + GAP + w <= vw - MARGIN;

  let effective: TooltipPlacement = placement;
  if (placement === 'top' && !fitsTop && fitsBottom) effective = 'bottom';
  else if (placement === 'bottom' && !fitsBottom && fitsTop) effective = 'top';
  else if (placement === 'left' && !fitsLeft && fitsRight) effective = 'right';
  else if (placement === 'right' && !fitsRight && fitsLeft) effective = 'left';

  let left = 0;
  let top = 0;

  if (effective === 'top') {
    left = anchorRect.left + (anchorRect.width - w) / 2;
    top = anchorRect.top - h - GAP;
  } else if (effective === 'bottom') {
    left = anchorRect.left + (anchorRect.width - w) / 2;
    top = anchorRect.bottom + GAP;
  } else if (effective === 'left') {
    left = anchorRect.left - w - GAP;
    top = anchorRect.top + (anchorRect.height - h) / 2;
  } else {
    left = anchorRect.right + GAP;
    top = anchorRect.top + (anchorRect.height - h) / 2;
  }

  const clampedLeft = Math.min(Math.max(MARGIN, left), Math.max(MARGIN, vw - w - MARGIN));
  const clampedTop = Math.min(Math.max(MARGIN, top), Math.max(MARGIN, vh - h - MARGIN));

  tooltip.style.left = `${clampedLeft}px`;
  tooltip.style.top = `${clampedTop}px`;
}

/**
 * HTML 標準 Popover API（`popover="manual"`）ベースの Shadow Root 対応ツールチップ。
 *
 * - ポインターホバーおよびキーボードフォーカスの両方で表示され、`Escape` で閉じる。
 * - `disabled` なボタンを包んでもポインターイベントを受け取れるようラッパー要素を起点に表示する。
 */
export function Tooltip({
  content,
  placement = 'top',
  block = false,
  disabled = false,
  children,
}: TooltipProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const nativePopover = supportsNativePopover();

  const isEmpty = content === null || content === undefined || content === '' || content === false;
  if (disabled && open) {
    setOpen(false);
  }
  const visible = open && !disabled;

  const attachTooltipRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) {
        return;
      }
      if (nativePopover && typeof el.showPopover === 'function') {
        try {
          el.showPopover();
        } catch {
          // 既に表示中または接続前の場合は無視
        }
      }
      const sync = () => {
        if (triggerRef.current) {
          positionTooltip(triggerRef.current, el, placement);
        }
      };
      sync();

      const root = el.getRootNode();
      const keyTarget: EventTarget = root instanceof ShadowRoot ? root : document;
      const onKeyDown = (event: Event) => {
        const keyEvent = event as KeyboardEvent;
        if (keyEvent.key === 'Escape') {
          keyEvent.preventDefault();
          keyEvent.stopPropagation();
          setOpen(false);
        }
      };

      window.addEventListener('resize', sync);
      window.addEventListener('scroll', sync, true);
      keyTarget.addEventListener('keydown', onKeyDown, true);

      return () => {
        window.removeEventListener('resize', sync);
        window.removeEventListener('scroll', sync, true);
        keyTarget.removeEventListener('keydown', onKeyDown, true);
        if (nativePopover && typeof el.hidePopover === 'function') {
          try {
            el.hidePopover();
          } catch {
            // 既に閉じている場合は無視
          }
        }
      };
    },
    [nativePopover, placement]
  );

  if (isEmpty) {
    return <>{children}</>;
  }

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: disabled な子要素も含めてホバー・フォーカスでツールチップを表示するラッパー */}
      <span
        ref={triggerRef}
        aria-describedby={visible ? tooltipId : undefined}
        onMouseEnter={() => {
          if (!disabled) setOpen(true);
        }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => {
          if (!disabled) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onPointerDown={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            setOpen(false);
          }
        }}
        className={cn(block ? 'flex' : 'inline-flex')}
      >
        {children}
      </span>
      {visible && (
        <div
          id={tooltipId}
          ref={attachTooltipRef}
          role='tooltip'
          popover={nativePopover ? 'manual' : undefined}
          className='rb-tooltip'
        >
          {content}
        </div>
      )}
    </>
  );
}
