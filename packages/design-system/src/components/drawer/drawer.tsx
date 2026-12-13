import { getDeepActiveElement } from '@repo/shadow-dom/runtime';
import { X } from 'lucide-react';
import {
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
  useCallback,
  useContext,
  useId,
  useRef,
} from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from '../button';
import { acquireScrollLock } from '../dialog/scroll-lock';
import { registerOpenModalDialog } from '../dialog/top-modal-store';

export type DrawerSide = 'right' | 'left';
export type DrawerSize = 'sm' | 'md' | 'lg' | 'wide';

const DRAWER_WIDTH: Record<DrawerSize, string> = {
  sm: 'w-(--rb-drawer-w-sm)',
  md: 'w-(--rb-drawer-w-md)',
  lg: 'w-(--rb-drawer-w-lg)',
  wide: 'w-(--rb-drawer-w-wide)',
};

const ISOLATED_KEY_EVENTS = ['keydown', 'keyup', 'keypress'] as const;
const IME_PROCESS_KEY_CODE = 229;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface DrawerContextValue {
  titleId: string;
  descriptionId: string;
  dismissible: boolean;
  onClose?: () => void;
  setDescriptionPresent: (present: boolean) => void;
  registerTitleElement: (el: HTMLHeadingElement | null) => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

export interface DrawerRootProps {
  open: boolean;
  onClose?: () => void;
  /** 開く方向（既定: `'right'`） */
  side?: DrawerSide;
  /** 幅プリセット（`wide` は 60svw 基準・最小 480px・モバイル 100vw） */
  size?: DrawerSize;
  /**
   * `true`（既定）のとき `<dialog>` + `showModal()` でモーダル描画する。
   * `false` のとき背景ページを操作・視認できる非モーダルサイドパネルとして描画する。
   */
  modal?: boolean;
  /** `false` のとき Esc キー・バックドロップクリック・閉じるボタンを無効化する */
  dismissible?: boolean;
  /** `modal={true}` 時にバックドロップクリックで閉じるか（既定: `true`） */
  closeOnBackdropClick?: boolean;
  /** `modal={false}` 時に Tab フォーカスをドロワー内で循環させるか（既定: `false`） */
  trapFocus?: boolean;
  'aria-label'?: string;
  children: ReactNode;
}

function openNativeDialog(el: HTMLDialogElement): void {
  if (el.open) {
    return;
  }
  if (typeof el.showModal === 'function') {
    try {
      el.showModal();
    } catch {
      el.setAttribute('open', '');
    }
  } else {
    el.setAttribute('open', '');
  }
}

function cycleTabFocus(container: HTMLElement, event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Tab') {
    return;
  }
  const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.tabIndex >= 0 && element.offsetParent !== null
  );
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) {
    return;
  }
  const active = getDeepActiveElement(container.ownerDocument);
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * 画面端から高さ `100svh` で展開するサイドドロワー。
 *
 * - `modal={true}`: HTML 標準 `<dialog>` + `showModal()` により Top Layer で描画し、スクロールロックとキーボード隔離を行う。
 * - `modal={false}`: 背景の業務画面を確認・操作しながら管理作業やプレビューを行える非モーダルドロワーとして描画する。
 */
export function DrawerRoot({
  open,
  onClose,
  side = 'right',
  size = 'md',
  modal = true,
  dismissible = true,
  closeOnBackdropClick = true,
  trapFocus = false,
  'aria-label': ariaLabel,
  children,
}: DrawerRootProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogElementRef = useRef<HTMLDialogElement | null>(null);
  const panelElementRef = useRef<HTMLElement | null>(null);
  const titleElementRef = useRef<HTMLHeadingElement | null>(null);
  const backdropMouseDownRef = useRef(false);
  const hasDescriptionRef = useRef(false);
  const releaseScrollLockRef = useRef<(() => void) | null>(null);
  const unregisterDialogRef = useRef<(() => void) | null>(null);

  const registerTitleElement = useCallback((el: HTMLHeadingElement | null) => {
    titleElementRef.current = el;
  }, []);

  const setDescriptionPresent = useCallback(
    (present: boolean) => {
      hasDescriptionRef.current = present;
      const el = modal ? dialogElementRef.current : panelElementRef.current;
      if (!el) return;
      if (present) {
        el.setAttribute('aria-describedby', descriptionId);
      } else {
        el.removeAttribute('aria-describedby');
      }
    },
    [descriptionId, modal]
  );

  const dialogRef = useCallback(
    (el: HTMLDialogElement | null) => {
      dialogElementRef.current = el;
      if (!el) {
        return;
      }
      if (hasDescriptionRef.current) {
        el.setAttribute('aria-describedby', descriptionId);
      }
      openNativeDialog(el);
      const prevUnregister = unregisterDialogRef.current;
      unregisterDialogRef.current = registerOpenModalDialog(el);
      prevUnregister?.();
      const prevRelease = releaseScrollLockRef.current;
      releaseScrollLockRef.current = acquireScrollLock(el.ownerDocument);
      prevRelease?.();

      const root = el.getRootNode();
      const shadowBoundary = root instanceof ShadowRoot ? root : null;
      const stopKeyPropagation = (event: Event) => {
        if (event.target instanceof Node && el.contains(event.target)) {
          event.stopPropagation();
        }
      };
      if (shadowBoundary) {
        for (const type of ISOLATED_KEY_EVENTS) {
          shadowBoundary.addEventListener(type, stopKeyPropagation);
        }
      }

      return () => {
        if (shadowBoundary) {
          for (const type of ISOLATED_KEY_EVENTS) {
            shadowBoundary.removeEventListener(type, stopKeyPropagation);
          }
        }
        unregisterDialogRef.current?.();
        unregisterDialogRef.current = null;
        releaseScrollLockRef.current?.();
        releaseScrollLockRef.current = null;
        if (el.open) {
          if (typeof el.close === 'function') {
            el.close();
          } else {
            el.removeAttribute('open');
          }
        }
        dialogElementRef.current = null;
      };
    },
    [descriptionId]
  );

  const panelRef = useCallback(
    (el: HTMLElement | null) => {
      panelElementRef.current = el;
      if (!el) {
        return;
      }
      if (hasDescriptionRef.current) {
        el.setAttribute('aria-describedby', descriptionId);
      }
      const focusTarget = titleElementRef.current ?? el;
      focusTarget.focus({ preventScroll: true });

      return () => {
        panelElementRef.current = null;
      };
    },
    [descriptionId]
  );

  if (!open) {
    return null;
  }

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    if (dismissible) {
      onClose?.();
    }
  };

  const handleNativeClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!open) {
      return;
    }
    if (!dismissible) {
      openNativeDialog(event.currentTarget);
      const prevUnregister = unregisterDialogRef.current;
      unregisterDialogRef.current = registerOpenModalDialog(event.currentTarget);
      prevUnregister?.();
      return;
    }
    unregisterDialogRef.current?.();
    unregisterDialogRef.current = null;
    releaseScrollLockRef.current?.();
    releaseScrollLockRef.current = null;
    onClose?.();
  };

  const handleMouseDown = (event: MouseEvent<HTMLDialogElement>) => {
    backdropMouseDownRef.current = event.target === event.currentTarget;
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    const startedOnBackdrop = backdropMouseDownRef.current;
    backdropMouseDownRef.current = false;
    if (
      dismissible &&
      closeOnBackdropClick &&
      startedOnBackdrop &&
      event.target === event.currentTarget
    ) {
      onClose?.();
    }
  };

  const handlePanelKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('dialog[open]')) {
      return;
    }
    const panel = panelElementRef.current;
    const hasOpenOverlay =
      panel !== null &&
      (panel.querySelector('[role="menu"]:not([hidden])') !== null ||
        Array.from(panel.querySelectorAll('[popover]')).some((node) => {
          try {
            return node.matches(':popover-open');
          } catch {
            return false;
          }
        }));
    const composing = event.nativeEvent.isComposing || event.keyCode === IME_PROCESS_KEY_CODE;
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      dismissible &&
      !composing &&
      !hasOpenOverlay
    ) {
      event.stopPropagation();
      onClose?.();
      return;
    }
    if (trapFocus && panel && !hasOpenOverlay) {
      cycleTabFocus(panel, event);
    }
  };

  return (
    <DrawerContext.Provider
      value={{
        titleId,
        descriptionId,
        dismissible,
        onClose,
        setDescriptionPresent,
        registerTitleElement,
      }}
    >
      {modal ? (
        <dialog
          ref={dialogRef}
          data-side={side}
          aria-modal='true'
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : titleId}
          onCancel={handleCancel}
          onClose={handleNativeClose}
          onKeyDown={(event) => event.stopPropagation()}
          onMouseDown={handleMouseDown}
          onClick={handleBackdropClick}
          className={cn('rb-drawer', DRAWER_WIDTH[size])}
        >
          {children}
        </dialog>
      ) : (
        <aside
          ref={panelRef}
          role='dialog'
          aria-modal='false'
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : titleId}
          tabIndex={-1}
          data-side={side}
          onKeyDown={handlePanelKeyDown}
          className={cn('rb-drawer-panel outline-none', DRAWER_WIDTH[size])}
        >
          {children}
        </aside>
      )}
    </DrawerContext.Provider>
  );
}

export interface DrawerHeaderProps {
  /** 右上の閉じるボタンを表示するか（既定: `true`） */
  showCloseButton?: boolean;
  closeLabel?: string;
  icon?: ReactNode;
  /** 閉じるボタンの左隣に配置する補助操作（メニュー等） */
  actions?: ReactNode;
  children: ReactNode;
}

export function DrawerHeader({
  showCloseButton = true,
  closeLabel = '閉じる',
  icon,
  actions,
  children,
}: DrawerHeaderProps) {
  const ctx = useContext(DrawerContext);

  return (
    <div className='flex shrink-0 items-start justify-between gap-4 border-b border-hairline bg-surface px-6 py-4'>
      <div className='flex min-w-0 items-start gap-3'>
        {icon && (
          <div
            className='mt-0.5 inline-flex shrink-0 items-center justify-center rounded-control border border-primary-border bg-primary-wash p-2 text-primary'
            aria-hidden='true'
          >
            {icon}
          </div>
        )}
        <div className='min-w-0'>{children}</div>
      </div>
      <div className='flex shrink-0 items-center gap-1'>
        {actions}
        {showCloseButton && ctx?.onClose && (
          <IconButton
            aria-label={closeLabel}
            size='sm'
            disabled={!ctx.dismissible}
            onClick={ctx.onClose}
          >
            <X className='size-4' strokeWidth={1.75} />
          </IconButton>
        )}
      </div>
    </div>
  );
}

export interface DrawerTitleProps {
  ref?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}

export function DrawerTitle({ ref, children }: DrawerTitleProps) {
  const ctx = useContext(DrawerContext);
  const registerTitleElement = ctx?.registerTitleElement;

  const setRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      registerTitleElement?.(node);
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLHeadingElement | null }).current = node;
      }
    },
    [ref, registerTitleElement]
  );

  return (
    <h2
      ref={setRef}
      id={ctx?.titleId}
      tabIndex={-1}
      className='m-0 text-lg font-semibold tracking-[-0.01em] text-fg leading-[1.4] outline-none'
    >
      {children}
    </h2>
  );
}

export function DrawerDescription({ children }: { children: ReactNode }) {
  const ctx = useContext(DrawerContext);
  const setDescriptionPresent = ctx?.setDescriptionPresent;

  const descRef = useCallback(
    (node: HTMLParagraphElement | null) => {
      if (!node || !setDescriptionPresent) {
        return;
      }
      setDescriptionPresent(true);
      return () => {
        setDescriptionPresent(false);
      };
    },
    [setDescriptionPresent]
  );

  return (
    <p
      ref={descRef}
      id={ctx?.descriptionId}
      className='mt-1 mb-0 text-xs leading-[1.6] text-fg-muted'
    >
      {children}
    </p>
  );
}

export interface DrawerBodyProps {
  /**
   * `'md'`（既定）は余白付きの縦スクロール領域として描画する。
   * `'none'` は独自スクロールを持つ画面向けのフルブリード flex コンテナ（直下の子は `min-h-0 flex-1` または `shrink-0` を付与すること）。
   */
  padding?: 'none' | 'md';
  children: ReactNode;
}

export function DrawerBody({ padding = 'md', children }: DrawerBodyProps) {
  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-contain',
        padding === 'md' ? 'px-6 py-5' : 'flex flex-col'
      )}
    >
      {children}
    </div>
  );
}

export interface DrawerFooterProps {
  align?: 'start' | 'end' | 'between';
  children: ReactNode;
}

export function DrawerFooter({ align = 'end', children }: DrawerFooterProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 flex-wrap items-center gap-3 border-t border-hairline bg-bg-subtle px-6 py-3.5',
        align === 'start' && 'justify-start',
        align === 'end' && 'justify-end',
        align === 'between' && 'justify-between'
      )}
    >
      {children}
    </div>
  );
}

export const Drawer = {
  Root: DrawerRoot,
  Header: DrawerHeader,
  Title: DrawerTitle,
  Description: DrawerDescription,
  Body: DrawerBody,
  Footer: DrawerFooter,
} as const;
