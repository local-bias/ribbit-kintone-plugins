import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../lib/cn';
import { Tooltip } from '../tooltip';
import type { FloatingActionButtonStatus } from './floating-action-button';

export interface HeaderActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> {
  ref?: Ref<HTMLButtonElement>;
  /** アクセシビリティのため必須 */
  'aria-label': string;
  /** ホバー・フォーカス時に下側へ表示するツールチップ（省略時は非表示） */
  tooltip?: ReactNode;
  /** 関連パネル／ドロワーが開いている状態 */
  active?: boolean;
  /** セーフモード等の抑制表示（グレースケール） */
  muted?: boolean;
  /** 右上の件数バッジ（1 以上のとき表示） */
  count?: number;
  /** 右下のステータスバッジ（警告・エラー等） */
  status?: FloatingActionButtonStatus;
  children: ReactNode;
}

/**
 * kintone ヘッダーメニュースペース向けのアイコン専用ボタン（48px × 48px）。
 *
 * - kintone 標準のヘッダーボタン群の高さ（48px = `size-12`）と矩形フォルムに揃えて違和感なく並ぶ。
 * - 件数バッジ・ステータスバッジ・ツールチップを共通スタイルで提供する。
 */
export function HeaderActionButton({
  ref,
  tooltip,
  active = false,
  muted = false,
  count,
  status,
  type = 'button',
  children,
  ...rest
}: HeaderActionButtonProps) {
  const showCount = typeof count === 'number' && count > 0;

  return (
    <Tooltip content={tooltip} placement='bottom'>
      <button
        ref={ref}
        type={type}
        data-active={active ? 'true' : undefined}
        data-muted={muted ? 'true' : undefined}
        className={cn(
          'relative inline-flex size-12 cursor-pointer items-center justify-center border p-0 select-none',
          'motion-safe:transition-[background-color,border-color,color,box-shadow] duration-150 ease-[var(--rb-ease)]',
          'focus-visible:outline-none focus-visible:shadow-focus',
          'disabled:cursor-not-allowed disabled:opacity-45',
          active
            ? 'border-primary bg-primary-wash text-primary'
            : 'border-border bg-bg-subtle text-fg-body hover:enabled:border-primary hover:enabled:bg-surface hover:enabled:text-primary active:enabled:bg-surface-hover',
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
            className='pointer-events-none absolute top-0.5 right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-pill border border-surface bg-primary px-1 text-2xs font-bold leading-none text-primary-fg tabular-nums'
          >
            {count}
          </span>
        )}
        {status && (
          <span
            aria-hidden='true'
            className={cn(
              'pointer-events-none absolute right-0.5 bottom-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-pill border border-surface px-0.5 text-2xs font-bold leading-none',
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
  );
}
