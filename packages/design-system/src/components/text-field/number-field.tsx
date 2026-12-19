import { Minus, Plus } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';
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
  /** 小数入力を許可するか（既定: `true`） */
  allowDecimal?: boolean;
  /** 入力確定時に空または不正値だった場合のフォールバック値（既定: 0、min/max で丸める） */
  emptyFallback?: number;
  /** 入力欄の左側に表示する記号・接頭辞（例: `±`） */
  startAdornment?: ReactNode;
  /** 入力欄の右側に表示する単位・接尾辞（例: `px`, `%`, `日`） */
  endAdornment?: ReactNode;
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
const INTERMEDIATE_INT_PATTERN = /^[+-]?\d*$/;

function normalizeNumber(value: number, allowDecimal: boolean, min?: number, max?: number): number {
  const rounded = allowDecimal ? value : Math.round(value);
  return clampNumber(rounded, min, max);
}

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
  allowDecimal = true,
  emptyFallback = 0,
  startAdornment,
  endAdornment,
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

  const safeValue = Number.isFinite(value)
    ? value
    : normalizeNumber(emptyFallback, allowDecimal, min, max);
  const displayText = focused ? draft : String(safeValue);
  const hasError = Boolean(error);
  const shouldShrink = Boolean(
    shrinkLabel || focused || displayText.length > 0 || startAdornment !== undefined
  );
  const isDecimalStep = allowDecimal && !Number.isInteger(step);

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
    const resolved = normalizeNumber(parsed ?? emptyFallback, allowDecimal, min, max);
    if (resolved !== value) {
      onValueChange(resolved);
    }
  };

  const handleChange = (raw: string) => {
    const pattern = allowDecimal ? INTERMEDIATE_NUMBER_PATTERN : INTERMEDIATE_INT_PATTERN;
    if (!pattern.test(raw.trim())) {
      return;
    }
    const parsed = parseFiniteNumber(raw);
    if (parsed !== null) {
      setDraft(raw);
      const clamped = normalizeNumber(parsed, allowDecimal, min, max);
      if (clamped !== value) {
        onValueChange(clamped);
      }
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
        data-has-start-adornment={startAdornment ? 'true' : undefined}
        data-invalid={hasError ? 'true' : undefined}
        data-shrink={shouldShrink ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
      >
        <div className='rb-number-control'>
          {startAdornment && (
            <span className='inline-flex shrink-0 select-none items-center pl-3.5 text-sm text-fg-muted'>
              {startAdornment}
            </span>
          )}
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
            className={cn(
              'h-full min-w-0 flex-1 border-0 bg-transparent text-md text-fg tabular-nums outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed',
              startAdornment ? 'pl-2' : 'pl-(--rb-input-px)',
              endAdornment || showStepper ? 'pr-2' : 'pr-(--rb-input-px)'
            )}
          />
          {endAdornment && (
            <span
              className={cn(
                'inline-flex shrink-0 select-none items-center text-sm text-fg-muted',
                showStepper ? 'pr-1' : 'pr-3.5'
              )}
            >
              {endAdornment}
            </span>
          )}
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

export interface NullableNumberFieldProps
  extends Omit<NumberFieldProps, 'value' | 'onValueChange' | 'emptyFallback'> {
  value: number | null;
  onValueChange: (value: number | null) => void;
}

/**
 * 空欄（`null`）を許容する数値入力フィールド。
 *
 * - 「指定なし」や任意入力の数値設定（最大幅 px、小数桁数など）に利用する。
 * - 空欄でフォーカスを外すと `null` を通知する。
 */
export function NullableNumberField({
  id: idProp,
  name,
  label,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  allowDecimal = true,
  startAdornment,
  endAdornment,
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
}: NullableNumberFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const messageId = `${id}-message`;

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const numericValue = value !== null && Number.isFinite(value) ? value : null;
  const displayText = focused ? draft : numericValue !== null ? String(numericValue) : '';
  const hasError = Boolean(error);
  const shouldShrink = Boolean(
    shrinkLabel || focused || displayText.length > 0 || startAdornment !== undefined
  );
  const isDecimalStep = allowDecimal && !Number.isInteger(step);

  const canDecrement =
    !disabled && (numericValue === null || min === undefined || numericValue > min);
  const canIncrement =
    !disabled && (numericValue === null || max === undefined || numericValue < max);

  const applyDelta = (direction: -1 | 1) => {
    if (disabled) return;
    const rawBase = focused
      ? (parseFiniteNumber(draft) ?? numericValue ?? min ?? 0)
      : (numericValue ?? min ?? 0);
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
    setDraft(numericValue !== null ? String(numericValue) : '');
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = parseFiniteNumber(draft);
    const resolved = parsed === null ? null : normalizeNumber(parsed, allowDecimal, min, max);
    if (resolved !== value) {
      onValueChange(resolved);
    }
  };

  const handleChange = (raw: string) => {
    if (raw.trim() === '') {
      setDraft('');
      if (value !== null) {
        onValueChange(null);
      }
      return;
    }
    const pattern = allowDecimal ? INTERMEDIATE_NUMBER_PATTERN : INTERMEDIATE_INT_PATTERN;
    if (!pattern.test(raw.trim())) {
      return;
    }
    const parsed = parseFiniteNumber(raw);
    if (parsed !== null) {
      setDraft(raw);
      const clamped = normalizeNumber(parsed, allowDecimal, min, max);
      if (clamped !== value) {
        onValueChange(clamped);
      }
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
        data-has-start-adornment={startAdornment ? 'true' : undefined}
        data-invalid={hasError ? 'true' : undefined}
        data-shrink={shouldShrink ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
      >
        <div className='rb-number-control'>
          {startAdornment && (
            <span className='inline-flex shrink-0 select-none items-center pl-3.5 text-sm text-fg-muted'>
              {startAdornment}
            </span>
          )}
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
            aria-valuenow={numericValue ?? undefined}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-invalid={hasError || undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={(event) => handleChange(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
            className={cn(
              'h-full min-w-0 flex-1 border-0 bg-transparent text-md text-fg tabular-nums outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed',
              startAdornment ? 'pl-2' : 'pl-(--rb-input-px)',
              endAdornment || showStepper ? 'pr-2' : 'pr-(--rb-input-px)'
            )}
          />
          {endAdornment && (
            <span
              className={cn(
                'inline-flex shrink-0 select-none items-center text-sm text-fg-muted',
                showStepper ? 'pr-1' : 'pr-3.5'
              )}
            >
              {endAdornment}
            </span>
          )}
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
