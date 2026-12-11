import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface ProgressBarProps {
  /** 0〜100 の進捗率（`indeterminate={true}` のときは省略可） */
  value?: number;
  /** 進捗率が算出できない処理中状態を表示する */
  indeterminate?: boolean;
  label?: string;
  detail?: string;
  tone?: 'primary' | 'success';
  size?: 'sm' | 'md';
}

/**
 * `tabular-nums` と1行固定ラベルで数値・文字長によるガタつきを防いだ共通プログレスバー。
 */
export function ProgressBar({
  value = 0,
  indeterminate = false,
  label,
  detail,
  tone = 'primary',
  size = 'md',
}: ProgressBarProps) {
  const clamped = Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;

  return (
    <div className='flex w-full flex-col gap-1.5'>
      {(label || detail) && (
        <div className='flex h-5 items-center justify-between gap-2 text-xs leading-5 text-fg-muted tabular-nums'>
          <span className='min-w-0 truncate' title={label}>
            {label}
          </span>
          <span className='shrink-0 whitespace-nowrap'>{detail}</span>
        </div>
      )}
      <div
        role='progressbar'
        aria-valuenow={indeterminate ? undefined : clamped}
        aria-valuetext={indeterminate && detail ? detail : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || undefined}
        data-indeterminate={indeterminate ? 'true' : undefined}
        className={cn(
          'w-full overflow-hidden rounded-surface bg-hairline',
          size === 'sm' ? 'h-1' : 'h-1.5'
        )}
      >
        <div
          className={cn(
            'h-full',
            indeterminate
              ? 'rb-progress-indeterminate'
              : 'transition-[width] duration-200 ease-[var(--rb-ease)] motion-reduce:transition-none',
            tone === 'success' ? 'bg-success' : 'bg-primary'
          )}
          style={indeterminate ? undefined : { width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export interface StepItem {
  key: string;
  label: string;
}

export interface StepIndicatorProps {
  steps: readonly StepItem[];
  currentKey: string;
}

/**
 * ウィザード用ステップインジケーター。
 * 現行サイドバーと同じ 2px コバルトライン × 透けるブルーウォッシュで現在ステップを示す。
 */
export function StepIndicator({ steps, currentKey }: StepIndicatorProps) {
  const currentIndex = steps.findIndex((s) => s.key === currentKey);

  return (
    <ol className='m-0 grid list-none grid-cols-2 gap-0 border-b border-hairline bg-surface p-0 sm:grid-cols-4'>
      {steps.map((step, index) => {
        const isCurrent = step.key === currentKey;
        const isDone = currentIndex > index;
        return (
          <li
            key={step.key}
            aria-current={isCurrent ? 'step' : undefined}
            className={cn(
              'flex items-center justify-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors duration-150',
              isCurrent
                ? 'border-b-primary bg-primary-wash font-semibold text-primary'
                : isDone
                  ? 'border-b-success bg-success-wash text-success-fg'
                  : 'border-b-transparent bg-surface text-fg-muted'
            )}
          >
            {isDone && (
              <Check className='h-3.5 w-3.5 shrink-0' strokeWidth={2} aria-hidden='true' />
            )}
            <span className='truncate'>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
