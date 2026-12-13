import { X } from 'lucide-react';
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useContext,
  useId,
  useRef,
} from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from '../button';
import { acquireScrollLock } from './scroll-lock';
import { registerOpenModalDialog } from './top-modal-store';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

const DIALOG_WIDTH: Record<DialogSize, string> = {
  sm: 'w-(--rb-dialog-w-sm)',
  md: 'w-(--rb-dialog-w-md)',
  lg: 'w-(--rb-dialog-w-lg)',
  xl: 'rb-dialog--xl',
  full: 'rb-dialog--full',
};

const ISOLATED_KEY_EVENTS = ['keydown', 'keyup', 'keypress'] as const;

interface DialogContextValue {
  titleId: string;
  descriptionId: string;
  dismissible: boolean;
  onClose?: () => void;
  setDescriptionPresent: (present: boolean) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export interface DialogRootProps {
  open: boolean;
  onClose?: () => void;
  /** `false` のとき Esc キー・バックドロップクリック・閉じるボタンを無効化する（処理中など） */
  dismissible?: boolean;
  size?: DialogSize;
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

/**
 * HTML 標準 `<dialog>` + `showModal()` による Top Layer モーダル。
 *
 * - Shadow Root の内側に留まったまま最前面描画されるため、ポータル不要でスタイル隔離と z-index 安全性を両立する。
 * - モーダル内のキーボードイベントは `<dialog>` 境界で伝播を止め、kintone 本体のショートカット誤発火を防ぐ。
 * - `dismissible={false}` 時は Chromium の CloseWatcher（Esc 連打バイパス）で閉じても即座に再表示して不整合を防ぐ。
 */
export function DialogRoot({
  open,
  onClose,
  dismissible = true,
  size = 'md',
  'aria-label': ariaLabel,
  children,
}: DialogRootProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogElementRef = useRef<HTMLDialogElement | null>(null);
  const backdropMouseDownRef = useRef(false);
  const hasDescriptionRef = useRef(false);
  const releaseScrollLockRef = useRef<(() => void) | null>(null);
  const unregisterDialogRef = useRef<(() => void) | null>(null);

  const setDescriptionPresent = useCallback(
    (present: boolean) => {
      hasDescriptionRef.current = present;
      const el = dialogElementRef.current;
      if (!el) return;
      if (present) {
        el.setAttribute('aria-describedby', descriptionId);
      } else {
        el.removeAttribute('aria-describedby');
      }
    },
    [descriptionId]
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

      // Shadow Root 境界でキーボードイベントを止め、内部の React ハンドラを生かしつつ kintone 本体への漏洩を防ぐ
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

  if (!open) {
    return null;
  }

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    if (dismissible) {
      onClose?.();
    }
  };

  // Esc 連打による CloseWatcher 強制閉鎖など、React 外から閉じられた場合の同期・再表示ガード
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
    if (dismissible && startedOnBackdrop && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  return (
    <DialogContext.Provider
      value={{ titleId, descriptionId, dismissible, onClose, setDescriptionPresent }}
    >
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Esc キーはネイティブ dialog の onCancel/onClose で処理する */}
      <dialog
        ref={dialogRef}
        aria-modal='true'
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : titleId}
        onCancel={handleCancel}
        onClose={handleNativeClose}
        onMouseDown={handleMouseDown}
        onClick={handleBackdropClick}
        className={cn('rb-dialog', DIALOG_WIDTH[size])}
      >
        {children}
      </dialog>
    </DialogContext.Provider>
  );
}

export interface DialogHeaderProps {
  /** 右上の閉じるボタンを表示するか（既定: `true`） */
  showCloseButton?: boolean;
  closeLabel?: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function DialogHeader({
  showCloseButton = true,
  closeLabel = '閉じる',
  icon,
  children,
}: DialogHeaderProps) {
  const ctx = useContext(DialogContext);

  return (
    <div className='flex items-start justify-between gap-4 border-b border-hairline px-6 py-5'>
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
      {showCloseButton && ctx?.onClose && (
        <IconButton
          aria-label={closeLabel}
          size='sm'
          disabled={!ctx.dismissible}
          onClick={ctx.onClose}
        >
          <X className='h-4 w-4' strokeWidth={1.75} />
        </IconButton>
      )}
    </div>
  );
}

export function DialogTitle({ children }: { children: ReactNode }) {
  const ctx = useContext(DialogContext);
  return (
    <h2
      id={ctx?.titleId}
      className='m-0 text-lg font-semibold tracking-[-0.01em] text-fg leading-[1.4]'
    >
      {children}
    </h2>
  );
}

export function DialogDescription({ children }: { children: ReactNode }) {
  const ctx = useContext(DialogContext);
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

export function DialogBody({ children }: { children: ReactNode }) {
  return <div className='flex-1 overflow-y-auto overscroll-contain px-6 py-5'>{children}</div>;
}

export interface DialogFooterProps {
  /** 左寄せ・両端揃え・右寄せ */
  align?: 'end' | 'between';
  children: ReactNode;
}

export function DialogFooter({ align = 'end', children }: DialogFooterProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-3 border-t border-hairline bg-bg-subtle px-6 py-4',
        align === 'between' ? 'justify-between' : 'justify-end'
      )}
    >
      {children}
    </div>
  );
}

export const Dialog = {
  Root: DialogRoot,
  Header: DialogHeader,
  Title: DialogTitle,
  Description: DialogDescription,
  Body: DialogBody,
  Footer: DialogFooter,
} as const;
