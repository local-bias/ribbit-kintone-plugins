import { type ReactNode, useId } from 'react';
import { cn } from '../../lib/cn';
import { FIELD_WIDTH_CLASS, type FieldWidth } from '../text-field/text-field';

export interface SliderMark {
  value: number;
  label?: ReactNode;
}

export interface SliderFieldProps {
  id?: string;
  name?: string;
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  marks?: readonly SliderMark[];
  /** 現在値をラベル横に表示するか（既定: true） */
  showValue?: boolean;
  /** 現在値の表示フォーマット */
  formatValue?: (value: number) => ReactNode;
  helperText?: string;
  error?: string;
  width?: FieldWidth;
  disabled?: boolean;
}

/**
 * 数値範囲を直感的に選択するためのスライダー入力コンポーネント。
 * `--rb-*` トークン準拠のネイティブ `<input type="range">` ラッパー。
 */
export function SliderField({
  id: idProp,
  name,
  label,
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  marks,
  showValue = true,
  formatValue,
  helperText,
  error,
  width = 'md',
  disabled = false,
}: SliderFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const messageId = `${id}-message`;
  const hasError = Boolean(error);
  const clamped = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  const range = max - min;
  const percent = range > 0 ? Math.min(100, Math.max(0, ((clamped - min) / range) * 100)) : 0;

  return (
    <div className={cn('flex flex-col gap-2', FIELD_WIDTH_CLASS[width])}>
      <div className='flex items-baseline justify-between gap-3'>
        <label htmlFor={id} className='text-sm font-medium text-fg'>
          {label}
        </label>
        {showValue && (
          <span className='shrink-0 text-sm font-semibold text-primary tabular-nums'>
            {formatValue ? formatValue(clamped) : clamped}
          </span>
        )}
      </div>

      <input
        id={id}
        name={name}
        type='range'
        min={min}
        max={max}
        step={step}
        value={clamped}
        disabled={disabled}
        data-invalid={hasError ? 'true' : undefined}
        aria-invalid={hasError || undefined}
        aria-describedby={error || helperText ? messageId : undefined}
        onChange={(event) => onValueChange(Number(event.currentTarget.value))}
        className='rb-slider'
        style={{
          background: `linear-gradient(to right, var(--rb-primary) 0%, var(--rb-primary) ${percent}%, var(--rb-border) ${percent}%, var(--rb-border) 100%)`,
        }}
      />

      {marks && marks.length > 0 && (
        <div className='flex items-center justify-between gap-2 text-xs text-fg-muted'>
          {marks.map((mark) => (
            <span key={mark.value} className='leading-4'>
              {mark.label ?? mark.value}
            </span>
          ))}
        </div>
      )}

      {error ? (
        <p id={messageId} className='m-0 text-xs font-medium text-destructive-fg-soft'>
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className='m-0 text-xs leading-[1.6] text-fg-muted'>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
