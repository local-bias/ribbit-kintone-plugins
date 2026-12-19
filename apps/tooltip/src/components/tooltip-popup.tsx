import { MOTION_EXIT_DURATION_MS } from '@repo/design-system';
import { isEventInside } from '@repo/design-system/shadow';
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useId,
  useRef,
  useState,
} from 'react';
import { TooltipHtmlContent } from '@/lib/components/tooltip-html-content';
import { sanitizeMaxWidth } from '@/lib/plugin';
import type { TooltipDesign, TooltipPlacement } from '@/schema/plugin-config';

const VIEWPORT_MARGIN = 12;
const POPUP_GAP = 8;
const HOVER_CLOSE_DELAY_MS = 120;

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Side = 'top' | 'bottom' | 'left' | 'right';

function pickSide(
  anchorRect: DOMRect,
  popupWidth: number,
  popupHeight: number,
  placement: TooltipPlacement,
  viewportWidth: number,
  viewportHeight: number
): Side {
  const spaceTop = anchorRect.top - POPUP_GAP - VIEWPORT_MARGIN;
  const spaceBottom = viewportHeight - anchorRect.bottom - POPUP_GAP - VIEWPORT_MARGIN;
  const spaceLeft = anchorRect.left - POPUP_GAP - VIEWPORT_MARGIN;
  const spaceRight = viewportWidth - anchorRect.right - POPUP_GAP - VIEWPORT_MARGIN;

  if (placement === 'auto') {
    if (spaceTop >= popupHeight) return 'top';
    if (spaceBottom >= popupHeight) return 'bottom';
    return spaceBottom >= spaceTop ? 'bottom' : 'top';
  }
  if (placement === 'top') {
    return spaceTop < popupHeight && spaceBottom > spaceTop ? 'bottom' : 'top';
  }
  if (placement === 'bottom') {
    return spaceBottom < popupHeight && spaceTop > spaceBottom ? 'top' : 'bottom';
  }
  if (placement === 'left') {
    return spaceLeft < popupWidth && spaceRight > spaceLeft ? 'right' : 'left';
  }
  return spaceRight < popupWidth && spaceLeft > spaceRight ? 'left' : 'right';
}

function positionPopup(
  anchor: HTMLElement,
  popup: HTMLDivElement,
  placement: TooltipPlacement
): boolean {
  const anchorRect = anchor.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  if (
    (anchorRect.width > 0 || anchorRect.height > 0) &&
    (anchorRect.bottom < 0 ||
      anchorRect.top > viewportHeight ||
      anchorRect.right < 0 ||
      anchorRect.left > viewportWidth)
  ) {
    return false;
  }

  // 右端付近の既存 left 値で幅が潰れた状態のまま測定されないよう、計測前に原点へリセットする
  popup.style.left = '0px';
  popup.style.top = '0px';

  const popupRect = popup.getBoundingClientRect();
  const popupWidth = popupRect.width > 0 ? popupRect.width : 240;
  const popupHeight = popupRect.height > 0 ? popupRect.height : 48;

  const side = pickSide(
    anchorRect,
    popupWidth,
    popupHeight,
    placement,
    viewportWidth,
    viewportHeight
  );

  let left: number;
  let top: number;

  if (side === 'top' || side === 'bottom') {
    left = anchorRect.left + anchorRect.width / 2 - popupWidth / 2;
    top = side === 'top' ? anchorRect.top - popupHeight - POPUP_GAP : anchorRect.bottom + POPUP_GAP;
  } else {
    top = anchorRect.top + anchorRect.height / 2 - popupHeight / 2;
    left =
      side === 'left' ? anchorRect.left - popupWidth - POPUP_GAP : anchorRect.right + POPUP_GAP;
  }

  const maxLeft = Math.max(VIEWPORT_MARGIN, viewportWidth - popupWidth - VIEWPORT_MARGIN);
  const maxTop = Math.max(VIEWPORT_MARGIN, viewportHeight - popupHeight - VIEWPORT_MARGIN);

  popup.dataset.side = side;
  popup.style.left = `${Math.min(Math.max(VIEWPORT_MARGIN, left), maxLeft)}px`;
  popup.style.top = `${Math.min(Math.max(VIEWPORT_MARGIN, top), maxTop)}px`;

  return true;
}

function matchesOutsideSelector(event: Event, selector: string): boolean {
  for (const node of event.composedPath()) {
    if (node instanceof Element && node.closest(selector)) {
      return true;
    }
  }
  return false;
}

/**
 * 自身の Shadow Root および `<slot>` 経由で投影されている祖先 Shadow Root をすべて収集する。
 * `scroll` イベントは Shadow DOM 境界を越えないため、ネストされた Shadow Root のスクロール追従に使う。
 */
function collectAncestorShadowRoots(start: Node): ShadowRoot[] {
  const roots = new Set<ShadowRoot>();
  let current: Node | null = start;

  while (current) {
    const root: Node = current.getRootNode();
    if (root instanceof ShadowRoot) {
      roots.add(root);
      const host: Element = root.host;
      current = host.assignedSlot ?? host.parentNode;
      continue;
    }

    if (current instanceof Element && current.assignedSlot) {
      current = current.assignedSlot;
      continue;
    }

    current = current.parentNode;
  }

  return Array.from(roots);
}

export interface TooltipPopupProps {
  mode: 'hover' | 'click';
  design: TooltipDesign;
  html: string;
  trigger: ReactNode;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  inline?: boolean;
  tabIndex?: number;
  title?: string;
  ariaLabel?: string;
  fieldAttrName?: string;
  fieldAttrValue?: string;
  ignoreOutsideSelector?: string;
  stopClickPropagation?: boolean;
}

/**
 * Shadow Root 内で完結し、HTML 標準 Popover API（Top Layer）で最前面描画するツールチップ。
 *
 * - `popover="manual"` により kintone 標準の `overflow: hidden` や `z-index` の影響を受けずに表示する。
 * - Popover API 非対応環境（happy-dom 等）では `hidden` 属性でフォールバック表示する。
 */
export function TooltipPopup({
  mode,
  design,
  html,
  trigger,
  open: controlledOpen,
  onOpenChange,
  inline = false,
  tabIndex,
  title,
  ariaLabel = 'ヒントを表示',
  fieldAttrName,
  fieldAttrValue,
  ignoreOutsideSelector,
  stopClickPropagation = false,
}: TooltipPopupProps) {
  const popupId = useId();
  const nativePopover = supportsNativePopover();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const [prevOpen, setPrevOpen] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  if (prevOpen !== isOpen) {
    setPrevOpen(isOpen);
    setIsClosing(!isOpen && !prefersReducedMotion());
  }

  const isRendered = isOpen || isClosing;
  const popupState = isOpen ? 'open' : 'closing';

  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  const placementRef = useRef(design.placement);
  placementRef.current = design.placement;
  const ignoreOutsideSelectorRef = useRef(ignoreOutsideSelector);
  ignoreOutsideSelectorRef.current = ignoreOutsideSelector;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChangeRef.current?.(nextOpen);
    },
    [isControlled]
  );

  const clearHoverCloseTimer = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const attachTriggerRef = useCallback(
    (el: HTMLButtonElement | null) => {
      triggerRef.current = el;
      if (!el) {
        return;
      }
      return () => {
        clearHoverCloseTimer();
        triggerRef.current = null;
      };
    },
    [clearHoverCloseTimer]
  );

  const scheduleHoverClose = useCallback(() => {
    clearHoverCloseTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null;
      setOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearHoverCloseTimer, setOpen]);

  const attachPopupRef = useCallback(
    (el: HTMLDivElement | null) => {
      popupRef.current = el;
      if (!el) {
        return;
      }

      if (nativePopover && typeof el.showPopover === 'function') {
        try {
          el.showPopover();
        } catch {
          // 既に表示中の場合は無視
        }
      }

      const syncPosition = () => {
        if (!isOpenRef.current) return;
        const anchor = triggerRef.current;
        if (!anchor) return;
        const visible = positionPopup(anchor, el, placementRef.current);
        if (!visible) {
          setOpen(false);
        }
      };

      syncPosition();

      const onScroll = (event: Event) => {
        if (!isOpenRef.current) return;
        if (event.target === el || (event.target instanceof Node && el.contains(event.target))) {
          return;
        }
        syncPosition();
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (!isOpenRef.current) return;
        if (event.key === 'Escape') {
          setOpen(false);
        }
      };

      const onOutsidePointerDown = (event: PointerEvent) => {
        if (!isOpenRef.current || modeRef.current !== 'click') return;
        if (isEventInside(event, triggerRef.current) || isEventInside(event, el)) {
          return;
        }
        const selector = ignoreOutsideSelectorRef.current;
        if (selector && matchesOutsideSelector(event, selector)) {
          return;
        }
        setOpen(false);
      };

      const ancestorShadowRoots = collectAncestorShadowRoots(el);

      window.addEventListener('resize', syncPosition);
      window.addEventListener('scroll', onScroll, true);
      for (const root of ancestorShadowRoots) {
        root.addEventListener('scroll', onScroll, true);
      }
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('pointerdown', onOutsidePointerDown, true);

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          syncPosition();
        });
        resizeObserver.observe(el);
      }

      return () => {
        clearHoverCloseTimer();
        window.removeEventListener('resize', syncPosition);
        window.removeEventListener('scroll', onScroll, true);
        for (const root of ancestorShadowRoots) {
          root.removeEventListener('scroll', onScroll, true);
        }
        document.removeEventListener('keydown', onKeyDown, true);
        document.removeEventListener('pointerdown', onOutsidePointerDown, true);
        resizeObserver?.disconnect();
        if (nativePopover && typeof el.hidePopover === 'function') {
          try {
            el.hidePopover();
          } catch {
            // 既に閉じている場合は無視
          }
        }
        popupRef.current = null;
      };
    },
    [clearHoverCloseTimer, nativePopover, setOpen]
  );

  const attachOpenPositionRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !isOpenRef.current) {
        return;
      }
      const anchor = triggerRef.current;
      const popup = popupRef.current;
      if (anchor && popup) {
        positionPopup(anchor, popup, design.placement);
      }
    },
    [design.placement]
  );

  const attachExitTimerRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIsClosing(false);
    }, MOTION_EXIT_DURATION_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const handleTriggerClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (stopClickPropagation) {
      event.stopPropagation();
    }
    if (mode === 'click') {
      setOpen(!isOpen);
    }
  };

  const handlePopupClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (stopClickPropagation) {
      event.stopPropagation();
    }
  };

  const handleHoverEnter = () => {
    if (mode !== 'hover') return;
    clearHoverCloseTimer();
    setOpen(true);
  };

  const handleHoverLeave = () => {
    if (mode !== 'hover') return;
    scheduleHoverClose();
  };

  const safeMaxWidth = sanitizeMaxWidth(design.maxWidth);
  const fieldAttrs =
    fieldAttrName && fieldAttrValue ? { [fieldAttrName]: fieldAttrValue } : undefined;

  return (
    <span
      className='rb-tooltip-trigger-wrap'
      data-inline={inline ? 'true' : undefined}
      title={title}
    >
      {/* kintone フィールド見出し内インライン埋め込み用の軽量トリガーのため、Button/IconButton ではなく専用スタイルの button を使用 */}
      <button
        ref={attachTriggerRef}
        type='button'
        className='rb-tooltip-trigger'
        tabIndex={tabIndex}
        title={title}
        aria-label={ariaLabel}
        aria-expanded={mode === 'click' ? isOpen : undefined}
        aria-describedby={mode === 'hover' && isOpen ? popupId : undefined}
        aria-controls={isOpen ? popupId : undefined}
        onClick={handleTriggerClick}
        onMouseEnter={handleHoverEnter}
        onMouseLeave={handleHoverLeave}
        onFocus={handleHoverEnter}
        onBlur={handleHoverLeave}
        {...fieldAttrs}
      >
        {trigger}
      </button>

      {isRendered &&
        (mode === 'hover' ? (
          // biome-ignore lint/a11y/useKeyWithClickEvents: ポップアップ内部クリックが親見出しのソート等へ伝播するのを防ぐ目的のみ
          <div
            id={popupId}
            ref={attachPopupRef}
            popover={nativePopover ? 'manual' : undefined}
            role='tooltip'
            data-state={popupState}
            title={title}
            className='rb-tooltip-popup'
            style={{
              backgroundColor: design.backgroundColor,
              color: design.foregroundColor,
              maxWidth: `min(${safeMaxWidth + 28}px, calc(100vw - 32px))`,
            }}
            onClick={handlePopupClick}
            onMouseEnter={handleHoverEnter}
            onMouseLeave={handleHoverLeave}
            onFocus={handleHoverEnter}
            onBlur={handleHoverLeave}
            {...fieldAttrs}
          >
            <div ref={isClosing ? attachExitTimerRef : attachOpenPositionRef}>
              <TooltipHtmlContent html={html} maxWidth={design.maxWidth} />
            </div>
          </div>
        ) : (
          // biome-ignore lint/a11y/useKeyWithClickEvents: Esc キーで閉じる制御は document の keydown で行い、ここでは親要素へのクリック伝播のみ止める
          <div
            id={popupId}
            ref={attachPopupRef}
            popover={nativePopover ? 'manual' : undefined}
            role='dialog'
            aria-label={ariaLabel}
            data-state={popupState}
            title={title}
            tabIndex={-1}
            className='rb-tooltip-popup'
            style={{
              backgroundColor: design.backgroundColor,
              color: design.foregroundColor,
              maxWidth: `min(${safeMaxWidth + 28}px, calc(100vw - 32px))`,
            }}
            onClick={handlePopupClick}
            {...fieldAttrs}
          >
            <div ref={isClosing ? attachExitTimerRef : attachOpenPositionRef}>
              <TooltipHtmlContent html={html} maxWidth={design.maxWidth} />
            </div>
          </div>
        ))}
    </span>
  );
}
