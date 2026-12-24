import { type ReactNode, useId } from 'react';
import { cn } from '../../lib/cn';

export interface SegmentedControlProps<T extends string> {
  'aria-label': string;
  /** どの候補にも一致しない状態（カスタム値など）を表す場合は null。 */
  value: T | null;
  onValueChange: (value: T) => void;
  options: readonly {
    value: T;
    label: string;
    /** アイコンや見本を表示する場合も、読み上げ用の label を指定する。 */
    content?: ReactNode;
    disabled?: boolean;
  }[];
  disabled?: boolean;
  fullWidth?: boolean;
}

/** 少数の候補を見比べて選ぶ単一選択。矢印キー操作はネイティブラジオに委ねる。 */
export function SegmentedControl<T extends string>({
  'aria-label': ariaLabel,
  value,
  onValueChange,
  options,
  disabled = false,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <div
      role='radiogroup'
      aria-label={ariaLabel}
      className={cn(
        'flex max-w-full flex-wrap gap-0.5 rounded-control border border-border bg-surface-subtle p-0.5',
        fullWidth ? 'w-full' : 'w-fit'
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const unavailable = disabled || option.disabled;
        return (
          <label
            key={option.value}
            title={option.content != null ? option.label : undefined}
            className={cn(
              'relative flex min-w-0 flex-auto select-none',
              unavailable ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            )}
          >
            <input
              className='peer sr-only'
              type='radio'
              name={name}
              value={option.value}
              aria-label={option.label}
              checked={selected}
              disabled={unavailable}
              onChange={() => onValueChange(option.value)}
            />
            <span
              className={cn(
                'flex min-h-8 w-full items-center justify-center rounded-control border py-1 text-sm font-medium leading-5 wrap-anywhere',
                'motion-safe:transition-colors duration-150 ease-[var(--rb-ease)]',
                'peer-focus-visible:z-10 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-primary',
                fullWidth ? 'px-1' : 'px-2.5',
                selected
                  ? 'border-primary bg-surface text-primary forced-colors:border-b-4 forced-colors:pb-0.25'
                  : 'border-transparent text-fg-body',
                !unavailable && !selected && 'hover:bg-surface-hover hover:text-fg'
              )}
            >
              {option.content ?? option.label}
            </span>
          </label>
        );
      })}
    </div>
  );
}
