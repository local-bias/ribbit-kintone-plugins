import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { type ReactNode, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { Button, IconButton } from '../button';
import {
  getServerTopModalDialogSnapshot,
  getTopModalDialogSnapshot,
  subscribeTopModalDialog,
} from '../dialog/top-modal-store';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  description?: string;
  action?: ToastAction;
  /** ミリ秒。`0` で自動消去しない（既定: 4000ms） */
  duration?: number;
}

export interface ToastItem {
  readonly id: number;
  readonly tone: ToastTone;
  readonly message: string;
  readonly description?: string;
  readonly action?: ToastAction;
  readonly closing?: boolean;
}

/** `--rb-duration-exit`（`tokens.css`）と同期する共通フェードアウト時間（ms） */
export const MOTION_EXIT_DURATION_MS = 120;
/** CSS 遷移開始の 1〜2 フレーム遅延を見込んだ DOM 除去マージン（ms） */
const EXIT_REMOVE_BUFFER_MS = 30;
const MAX_VISIBLE_TOASTS = 5;
const MAX_TOTAL_TOASTS = 10;

type Listener = () => void;

let nextToastId = 1;
let toasts: readonly ToastItem[] = [];
const listeners = new Set<Listener>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const exitTimers = new Map<number, ReturnType<typeof setTimeout>>();
const activePopoverViewports = new Set<HTMLDivElement>();

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

function showViewportPopover(el: HTMLDivElement): void {
  if (!supportsNativePopover() || !el.isConnected) {
    return;
  }
  try {
    if (el.matches(':popover-open')) {
      el.hidePopover();
    }
    el.showPopover();
  } catch {
    // 非対応環境や遷移中の DOM 状態では popover 属性を外して通常の fixed 配置へフォールバック
    activePopoverViewports.delete(el);
    el.removeAttribute('popover');
  }
}

function hideViewportPopover(el: HTMLDivElement): void {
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

function promoteActiveToastPopovers(): void {
  for (const el of activePopoverViewports) {
    showViewportPopover(el);
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): readonly ToastItem[] {
  return toasts;
}

function clearToastTimers(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const exitTimer = exitTimers.get(id);
  if (exitTimer !== undefined) {
    clearTimeout(exitTimer);
    exitTimers.delete(id);
  }
}

function removeToastImmediately(id: number): void {
  clearToastTimers(id);
  const next = toasts.filter((item) => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

function dismissToast(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const target = toasts.find((item) => item.id === id);
  if (!target || target.closing) {
    return;
  }
  if (prefersReducedMotion()) {
    removeToastImmediately(id);
    return;
  }
  toasts = toasts.map((item) => (item.id === id ? { ...item, closing: true } : item));
  emit();

  const exitTimer = setTimeout(() => {
    removeToastImmediately(id);
  }, MOTION_EXIT_DURATION_MS + EXIT_REMOVE_BUFFER_MS);
  exitTimers.set(id, exitTimer);
}

function pushToast(tone: ToastTone, message: string, options: ToastOptions = {}): number {
  const id = nextToastId++;
  const item: ToastItem = {
    id,
    tone,
    message,
    description: options.description,
    action: options.action,
  };

  toasts = [...toasts, item];

  // アクティブなトーストが上限を超えた分は最古から滑らかに退場させる
  const activeToasts = toasts.filter((t) => !t.closing);
  if (activeToasts.length > MAX_VISIBLE_TOASTS) {
    const overflowCount = activeToasts.length - MAX_VISIBLE_TOASTS;
    for (const overflow of activeToasts.slice(0, overflowCount)) {
      dismissToast(overflow.id);
    }
  }

  // 短時間の大量連打時でも DOM が際限なく増えないよう総件数の安全上限を維持する
  if (toasts.length > MAX_TOTAL_TOASTS) {
    for (const evicted of toasts.slice(0, toasts.length - MAX_TOTAL_TOASTS)) {
      clearToastTimers(evicted.id);
    }
    toasts = toasts.slice(-MAX_TOTAL_TOASTS);
  }

  promoteActiveToastPopovers();
  emit();

  const duration = options.duration ?? 4000;
  if (duration > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, duration);
    timers.set(id, timer);
  }
  return id;
}

/**
 * Shadow Root 内の `<ToastViewport />` へ通知を送る外部ストア API。
 * `useEffect` / `useLayoutEffect` に依存せず `useSyncExternalStore` で購読する。
 */
export const rbToast = {
  info: (message: string, options?: ToastOptions) => pushToast('info', message, options),
  success: (message: string, options?: ToastOptions) => pushToast('success', message, options),
  warning: (message: string, options?: ToastOptions) => pushToast('warning', message, options),
  error: (message: string, options?: ToastOptions) => pushToast('error', message, options),
  dismiss: dismissToast,
  clear: () => {
    for (const timer of timers.values()) {
      clearTimeout(timer);
    }
    timers.clear();
    for (const exitTimer of exitTimers.values()) {
      clearTimeout(exitTimer);
    }
    exitTimers.clear();
    if (toasts.length > 0) {
      toasts = [];
      emit();
    }
  },
} as const;

const TONE_BORDER: Record<ToastTone, string> = {
  info: 'border-l-primary',
  success: 'border-l-success',
  warning: 'border-l-warning',
  error: 'border-l-destructive',
};

const TONE_ICON: Record<ToastTone, ReactNode> = {
  info: <Info className='h-4 w-4 text-primary' strokeWidth={1.75} />,
  success: <CheckCircle2 className='h-4 w-4 text-success-fg' strokeWidth={1.75} />,
  warning: <AlertTriangle className='h-4 w-4 text-warning-fg' strokeWidth={1.75} />,
  error: <XCircle className='h-4 w-4 text-destructive-fg-soft' strokeWidth={1.75} />,
};

export type ToastPlacement = 'bottom-right' | 'bottom-left';

export interface ToastViewportProps {
  closeLabel?: string;
  placement?: ToastPlacement;
}

/**
 * Shadow Root 内の下部（右下または左下）に固定表示される通知領域。
 * スクリーンリーダーの読み上げを取りこぼさないよう、`aria-live` コンテナ自体は常にマウントを維持する。
 */
export function ToastViewport({
  closeLabel = '通知を閉じる',
  placement = 'bottom-right',
}: ToastViewportProps = {}) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { dialog: topModalDialog, revision: modalRevision } = useSyncExternalStore(
    subscribeTopModalDialog,
    getTopModalDialogSnapshot,
    getServerTopModalDialogSnapshot
  );
  const portalTarget = topModalDialog?.isConnected ? topModalDialog : null;
  const useModalPopover = portalTarget !== null && supportsNativePopover();

  const viewportRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el || !useModalPopover || !portalTarget) {
        return;
      }
      // modalRevision 変化時（dismissible=false の強制 close 復帰など）にも Top Layer 最前面へ再昇格させる
      void modalRevision;
      activePopoverViewports.add(el);
      showViewportPopover(el);
      return () => {
        activePopoverViewports.delete(el);
        hideViewportPopover(el);
      };
    },
    [useModalPopover, portalTarget, modalRevision]
  );

  const viewport = (
    <div
      ref={viewportRef}
      popover={useModalPopover ? 'manual' : undefined}
      data-placement={placement}
      aria-live='polite'
      aria-atomic='false'
      className={cn(
        'rb-toast-viewport pointer-events-none fixed bottom-6 z-[9999] flex w-(--rb-toast-max-w) flex-col-reverse',
        placement === 'bottom-left' ? 'left-6' : 'right-6'
      )}
    >
      {items.map((item, index) => {
        const state = item.closing ? 'closing' : 'open';
        // flex-col-reverse で下のトーストほど前面に配置し、上のトーストの下方向シャドウが下のカードへ被るのを防ぐ
        // open は常に closing より前面とし、closing 同士も下側を前面に保つ
        const baseOrder = items.length - index;
        const stackZIndex = item.closing ? baseOrder : items.length + baseOrder;
        return (
          <div
            key={item.id}
            data-state={state}
            className='rb-toast-slot'
            style={{ zIndex: stackZIndex }}
          >
            <div className='rb-toast-slot-inner'>
              <div
                role={item.tone === 'error' ? 'alert' : 'status'}
                data-state={state}
                className={cn(
                  'rb-toast-animate flex items-start gap-3 rounded-surface border border-hairline border-l-2 bg-surface px-4 py-3.5 text-fg shadow-elev-3',
                  item.closing ? 'pointer-events-none' : 'pointer-events-auto',
                  TONE_BORDER[item.tone]
                )}
              >
                <span className='mt-0.5 inline-flex shrink-0 items-center' aria-hidden='true'>
                  {TONE_ICON[item.tone]}
                </span>
                <div className='min-w-0 flex-1'>
                  <p className='m-0 text-sm font-semibold leading-[1.45] text-fg'>{item.message}</p>
                  {item.description && (
                    <p className='mt-1 mb-0 text-xs leading-[1.55] text-fg-muted'>
                      {item.description}
                    </p>
                  )}
                  {item.action && (
                    <div className='mt-2.5'>
                      <Button
                        variant='primary-outline'
                        size='sm'
                        disabled={item.closing}
                        onClick={() => {
                          if (item.closing) return;
                          item.action?.onClick();
                          dismissToast(item.id);
                        }}
                      >
                        {item.action.label}
                      </Button>
                    </div>
                  )}
                </div>
                <IconButton
                  aria-label={closeLabel}
                  size='sm'
                  disabled={item.closing}
                  onClick={() => {
                    if (item.closing) return;
                    dismissToast(item.id);
                  }}
                >
                  <X className='h-3.5 w-3.5' strokeWidth={1.75} />
                </IconButton>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  if (portalTarget) {
    return createPortal(viewport, portalTarget);
  }

  return viewport;
}

export interface DesignSystemNotifierOptions {
  saveDescription?: string;
  returnLabel?: string;
  saveWithReturnAction?: boolean;
}

/**
 * `@repo/plugin` の `PluginConfigNotifier` と互換のある通知アダプタを生成する。
 */
export function createDesignSystemNotifier(options: DesignSystemNotifierOptions = {}) {
  const {
    saveDescription = 'アプリ設定に戻り、「アプリを更新」ボタンを押すと、設定が反映されます。',
    returnLabel = 'プラグイン一覧へ戻る',
    saveWithReturnAction = false,
  } = options;

  return {
    success: (message: string, notifyOptions?: { isSave?: boolean }) => {
      if (notifyOptions?.isSave && saveWithReturnAction) {
        rbToast.success(message, {
          description: saveDescription,
          action: {
            label: returnLabel,
            onClick: () => history.back(),
          },
          duration: 6000,
        });
        return;
      }
      rbToast.success(message);
    },
    error: (message: string) => {
      rbToast.error(message);
    },
  };
}
