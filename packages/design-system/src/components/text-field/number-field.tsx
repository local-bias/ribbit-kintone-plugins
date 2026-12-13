import { Minus, Plus } from 'lucide-react';
import { type KeyboardEvent, useId, useState } from 'react';
import { cn } from '../../lib/cn';
import { FIELD_WIDTH_CLASS, type FieldSize, type FieldWidth } from './text-field';

export interface NumberFieldProps {
  id?: string;
  name?: string;
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** 入力確定時に空または不正値だった場合のフォールバック値（既定: 0、min/max で丸める） */
  emptyFallback?: number;
  /** 増減ステッパーボタンを表示するか */
  showStepper?: boolean;
  /** 増減ボタンのアクセシビリティラベル */
  decrementLabel?: string;
  incrementLabel?: string;
  placeholder?: string;
  helperText?: string;
  error?: string;
  width?: FieldWidth;
  size?: FieldSize;
  disabled?: boolean;
  required?: boolean;
  shrinkLabel?: boolean;
}

const INTERMEDIATE_NUMBER_PATTERN = /^[+-]?(?:\d+\.?|\.\d*)?$/;

function clampNumber(value: number, min?: number, max?: number): number {
  let result = value;
  if (min !== undefined && result < min) result = min;
  if (max !== undefined && result > max) result = max;
  return Object.is(result, -0) ? 0 : result;
}

function roundToStepPrecision(value: number, step: number): number {
  const stepText = String(step);
  const decimalIndex = stepText.indexOf('.');
  if (decimalIndex === -1) {
    return value;
  }
  const decimals = stepText.length - decimalIndex - 1;
  return Number(value.toFixed(decimals));
}

function parseFiniteNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (
    trimmed === '' ||
    trimmed === '-' ||
    trimmed === '+' ||
    trimmed === '.' ||
    trimmed === '-.' ||
    trimmed === '+.'
  ) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * 入力途中の空文字・マイナス記号を保持し、確定時に安全に丸める数値入力フィールド。
 *
 * - `showStepper` で `−` / `+` ボタンによる増減操作を付けられる。
 * - ArrowUp / ArrowDown キーでの増減や `min` / `max` のクランプに対応する。
 */
export function NumberField({
  id: idProp,
  name,
  label,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  emptyFallback = 0,
  showStepper = false,
  decrementLabel,
  incrementLabel,
  placeholder,
  helperText,
  error,
  width = 'sm',
  size = 'md',
  disabled = false,
  required = false,
  shrinkLabel,
}: NumberFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const messageId = `${id}-message`;

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const safeValue = Number.isFinite(value) ? value : clampNumber(emptyFallback, min, max);
  const displayText = focused ? draft : String(safeValue);
  const hasError = Boolean(error);
  const shouldShrink = Boolean(shrinkLabel || focused || displayText.length > 0);
  const isDecimalStep = !Number.isInteger(step);

  const canDecrement = !disabled && (min === undefined || safeValue > min);
  const canIncrement = !disabled && (max === undefined || safeValue < max);

  const applyDelta = (direction: -1 | 1) => {
    if (disabled) return;
    const rawBase = focused ? (parseFiniteNumber(draft) ?? safeValue) : safeValue;
    const base = clampNumber(rawBase, min, max);
    const next = clampNumber(roundToStepPrecision(base + step * direction, step), min, max);
    if (focused) {
      setDraft(String(next));
    }
    if (next !== value) {
      onValueChange(next);
    }
  };

  const handleFocus = () => {
    setFocused(true);
    setDraft(String(safeValue));
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = parseFiniteNumber(draft);
    const resolved = clampNumber(parsed ?? emptyFallback, min, max);
    if (resolved !== value) {
      onValueChange(resolved);
    }
  };

  const handleChange = (raw: string) => {
    const parsed = parseFiniteNumber(raw);
    if (parsed !== null) {
      setDraft(raw);
      const clamped = clampNumber(parsed, min, max);
      if (clamped !== value) {
        onValueChange(clamped);
      }
      return;
    }
    if (!INTERMEDIATE_NUMBER_PATTERN.test(raw.trim())) {
      return;
    }
    setDraft(raw);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      applyDelta(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      applyDelta(-1);
    }
  };

  return (
    <div className={cn('flex flex-col gap-1.5', FIELD_WIDTH_CLASS[width])}>
      <div
        className='rb-outlined'
        data-size={size === 'sm' ? 'sm' : undefined}
        data-invalid={hasError ? 'true' : undefined}
        data-shrink={shouldShrink ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
      >
        <div className='rb-number-control'>
          <input
            id={id}
            name={name}
            type='text'
            role='spinbutton'
            inputMode={isDecimalStep ? 'decimal' : 'numeric'}
            autoComplete='off'
            disabled={disabled}
            required={required}
            value={displayText}
            placeholder={placeholder ?? ' '}
            aria-valuenow={safeValue}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-invalid={hasError || undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={(event) => handleChange(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
            className='h-full min-w-0 flex-1 border-0 bg-transparent px-(--rb-input-px) text-md text-fg tabular-nums outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed'
          />
          {showStepper && (
            <div className='mr-1.5 inline-flex shrink-0 items-center gap-0.5'>
              <button
                type='button'
                tabIndex={-1}
                disabled={!canDecrement}
                aria-label={decrementLabel ?? `${label}を減らす`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyDelta(-1)}
                className='inline-flex size-7 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-fg-muted transition-colors hover:enabled:bg-surface-hover hover:enabled:text-fg disabled:cursor-not-allowed disabled:opacity-35'
              >
                <Minus className='size-3.5' strokeWidth={2} aria-hidden='true' />
              </button>
              <button
                type='button'
                tabIndex={-1}
                disabled={!canIncrement}
                aria-label={incrementLabel ?? `${label}を増やす`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyDelta(1)}
                className='inline-flex size-7 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-fg-muted transition-colors hover:enabled:bg-surface-hover hover:enabled:text-fg disabled:cursor-not-allowed disabled:opacity-35'
              >
                <Plus className='size-3.5' strokeWidth={2} aria-hidden='true' />
              </button>
            </div>
          )}
        </div>
        <label htmlFor={id} className='rb-outlined-label'>
          {label}
        </label>
      </div>
      {error ? (
        <p id={messageId} className='m-0 pl-1 text-xs font-medium text-destructive-fg-soft'>
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className='m-0 pl-1 text-xs leading-[1.6] text-fg-muted'>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
