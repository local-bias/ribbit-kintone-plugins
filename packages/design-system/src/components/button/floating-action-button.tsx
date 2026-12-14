import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../lib/cn';
import { Tooltip } from '../tooltip';

export type FloatingActionButtonPlacement = 'bottom-right' | 'bottom-left';

export interface FloatingActionButtonStatus {
  tone: 'warning' | 'destructive';
  icon: ReactNode;
}

export interface FloatingActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> {
  ref?: Ref<HTMLButtonElement>;
  /** アクセシビリティのため必須 */
  'aria-label': string;
  /** 設置位置（既定: 'bottom-right'） */
  placement?: FloatingActionButtonPlacement;
  /** ホバー・フォーカス時に画面内側へ表示するツールチップ（省略時は非表示） */
  tooltip?: ReactNode;
  /** 関連パネル／ドロワーが開いている状態 */
  active?: boolean;
  /** セーフモード等の抑制表示（グレースケール） */
  muted?: boolean;
  /** 通常時は控えめな透明度にし、ホバー・フォーカス・active 時に完全表示する（既定: true） */
  subtle?: boolean;
  /** 右上の件数バッジ（1 以上のとき表示） */
  count?: number;
  /** 右下のステータスバッジ（警告・エラー等） */
  status?: FloatingActionButtonStatus;
  children: ReactNode;
}

/**
 * 業務画面の右下に常駐するフローティング起動ボタン。
 *
 * - タッチ領域 56px（`size-14`）を確保し、件数バッジ・状態バッジ・ツールチップを統一スタイルで提供する。
 */
export function FloatingActionButton({
  ref,
  placement = 'bottom-right',
  tooltip,
  active = false,
  muted = false,
  subtle = true,
  count,
  status,
  type = 'button',
  children,
  ...rest
}: FloatingActionButtonProps) {
  const showCount = typeof count === 'number' && count > 0;
  const isLeft = placement === 'bottom-left';

  return (
    <div
      data-placement={placement}
      className={cn(
        'fixed bottom-4 z-(--rb-z-fab) sm:bottom-6',
        isLeft ? 'left-4 sm:left-6' : 'right-4 sm:right-6'
      )}
    >
      <Tooltip content={tooltip} placement={isLeft ? 'right' : 'left'}>
        <button
          ref={ref}
          type={type}
          data-active={active ? 'true' : undefined}
          data-muted={muted ? 'true' : undefined}
          className={cn(
            'relative inline-flex size-14 cursor-pointer items-center justify-center rounded-pill border p-0 select-none',
            'motion-safe:transition-[opacity,background-color,border-color,color,box-shadow] duration-150 ease-[var(--rb-ease)]',
            'focus-visible:outline-none focus-visible:shadow-focus-wide',
            'disabled:cursor-not-allowed disabled:opacity-45',
            active
              ? 'border-primary bg-primary text-primary-fg shadow-elev-primary hover:enabled:bg-primary-hover hover:enabled:shadow-elev-primary-hover'
              : 'border-primary-border bg-surface text-primary shadow-elev-3 hover:enabled:border-primary hover:enabled:bg-primary-wash hover:enabled:shadow-elev-4',
            subtle && !active && 'opacity-70 hover:opacity-100 focus-visible:opacity-100',
            muted && 'grayscale'
          )}
          {...rest}
        >
          <span className='inline-flex items-center justify-center' aria-hidden='true'>
            {children}
          </span>
          {showCount && (
            <span
              aria-hidden='true'
              className={cn(
                'pointer-events-none absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-pill border border-surface px-1.5 text-2xs font-bold leading-none tabular-nums',
                active ? 'bg-surface text-primary shadow-elev-1' : 'bg-primary text-primary-fg'
              )}
            >
              {count}
            </span>
          )}
          {status && (
            <span
              aria-hidden='true'
              className={cn(
                'pointer-events-none absolute -right-1 -bottom-1 inline-flex h-5 min-w-5 items-center justify-center rounded-pill border border-surface px-1 text-2xs font-bold leading-none',
                status.tone === 'destructive'
                  ? 'bg-destructive text-destructive-fg'
                  : 'bg-warning text-white'
              )}
            >
              {status.icon}
            </span>
          )}
        </button>
      </Tooltip>
    </div>
  );
}
