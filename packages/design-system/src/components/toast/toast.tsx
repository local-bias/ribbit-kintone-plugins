import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { type ReactNode, useSyncExternalStore } from 'react';
import { cn } from '../../lib/cn';
import { Button, IconButton } from '../button';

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
}

type Listener = () => void;

let nextToastId = 1;
let toasts: readonly ToastItem[] = [];
const listeners = new Set<Listener>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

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

function dismissToast(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const next = toasts.filter((item) => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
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
  toasts = [...toasts.slice(-4), item];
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

export interface ToastViewportProps {
  closeLabel?: string;
}

/**
 * Shadow Root 内の右下に固定表示される通知領域。
 * スクリーンリーダーの読み上げを取りこぼさないよう、`aria-live` コンテナ自体は常にマウントを維持する。
 */
export function ToastViewport({ closeLabel = '通知を閉じる' }: ToastViewportProps = {}) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return (
    <div
      aria-live='polite'
      aria-atomic='false'
      className='pointer-events-none fixed right-6 bottom-6 z-[9999] flex max-w-[min(420px,calc(100vw-32px))] flex-col gap-2.5'
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'rb-toast-animate pointer-events-auto flex items-start gap-3 rounded-surface border border-hairline border-l-2 bg-surface px-4 py-3.5 text-fg shadow-elev-4',
            TONE_BORDER[item.tone]
          )}
        >
          <span className='mt-[2px] inline-flex shrink-0 items-center' aria-hidden='true'>
            {TONE_ICON[item.tone]}
          </span>
          <div className='min-w-0 flex-1'>
            <p className='m-0 text-[13.5px] font-semibold leading-[1.45] text-fg'>{item.message}</p>
            {item.description && (
              <p className='mt-1 mb-0 text-[12px] leading-[1.55] text-fg-muted'>
                {item.description}
              </p>
            )}
            {item.action && (
              <div className='mt-2.5'>
                <Button
                  variant='primary-outline'
                  size='sm'
                  onClick={() => {
                    item.action?.onClick();
                    dismissToast(item.id);
                  }}
                >
                  {item.action.label}
                </Button>
              </div>
            )}
          </div>
          <IconButton aria-label={closeLabel} size='sm' onClick={() => dismissToast(item.id)}>
            <X className='h-3.5 w-3.5' strokeWidth={1.75} />
          </IconButton>
        </div>
      ))}
    </div>
  );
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
