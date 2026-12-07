import { Check } from 'lucide-react';
import { createContext, type ReactNode, useContext, useId } from 'react';
import { cn } from '../../lib/cn';

export interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
}

/**
 * 共通チェックボックス（微角丸 4px + コバルトブルー）。
 */
export function Checkbox({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id: idProp,
}: CheckboxProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-start gap-2.5 select-none',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      )}
    >
      <span className='relative mt-[2px] inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center'>
        <input
          id={id}
          type='checkbox'
          checked={checked}
          disabled={disabled}
          onChange={(e) => onCheckedChange(e.target.checked)}
          className='peer sr-only'
        />
        <span
          aria-hidden='true'
          className={cn(
            'inline-flex h-[18px] w-[18px] items-center justify-center rounded-control border',
            'transition-[background-color,border-color,box-shadow] duration-150 ease-[var(--rb-ease)]',
            'peer-focus-visible:shadow-[0_0_0_3px_var(--rb-ring)]',
            checked
              ? 'border-primary bg-primary text-primary-fg'
              : 'border-border-strong bg-surface hover:border-primary'
          )}
        >
          {checked && <Check className='h-3.5 w-3.5' strokeWidth={2.5} />}
        </span>
      </span>
      {(label || description) && (
        <span className='flex min-w-0 flex-col gap-0.5'>
          {label && <span className='text-[14px] leading-[22px] text-fg'>{label}</span>}
          {description && (
            <span className='text-[12px] leading-[1.6] text-fg-muted'>{description}</span>
          )}
        </span>
      )}
    </label>
  );
}

interface RadioGroupContextValue {
  name: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupProps {
  value: string;
  onValueChange: (value: string) => void;
  name?: string;
  disabled?: boolean;
  orientation?: 'vertical' | 'horizontal';
  'aria-label'?: string;
  children: ReactNode;
}

/**
 * 共通ラジオグループ。`Radio` と組み合わせて使用する。
 */
export function RadioGroup({
  value,
  onValueChange,
  name: nameProp,
  disabled = false,
  orientation = 'vertical',
  'aria-label': ariaLabel,
  children,
}: RadioGroupProps) {
  const generatedName = useId();
  const name = nameProp ?? generatedName;

  return (
    <RadioGroupContext.Provider value={{ name, value, onValueChange, disabled }}>
      <div
        role='radiogroup'
        aria-label={ariaLabel}
        className={cn(
          'flex',
          orientation === 'horizontal' ? 'flex-wrap items-center gap-5' : 'flex-col gap-2.5'
        )}
      >
        {children}
      </div>
    </RadioGroupContext.Provider>
  );
}

export interface RadioProps {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
}

/**
 * `RadioGroup` 内で使用する単一ラジオ項目。
 */
export function Radio({
  value,
  label,
  description,
  disabled: disabledProp,
  id: idProp,
}: RadioProps) {
  const ctx = useContext(RadioGroupContext);
  const generatedId = useId();
  const id = idProp ?? generatedId;

  if (!ctx) {
    throw new Error('Radio は RadioGroup の内側で使用してください');
  }

  const checked = ctx.value === value;
  const disabled = Boolean(ctx.disabled || disabledProp);

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-start gap-2.5 select-none',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      )}
    >
      <span className='relative mt-[2px] inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center'>
        <input
          id={id}
          type='radio'
          name={ctx.name}
          value={value}
          checked={checked}
          disabled={disabled}
          onChange={() => ctx.onValueChange(value)}
          className='peer sr-only'
        />
        <span
          aria-hidden='true'
          className={cn(
            'relative block h-[18px] w-[18px] rounded-pill border',
            'transition-[border-color,box-shadow] duration-150 ease-[var(--rb-ease)]',
            'peer-focus-visible:shadow-[0_0_0_3px_var(--rb-ring)]',
            checked
              ? 'border-primary bg-surface'
              : 'border-border-strong bg-surface hover:border-primary'
          )}
        >
          {/* 外径 18px / border 1px (= 内径 16px) に対し内円 10px で上下左右 3px 均一の同心円にする */}
          {checked && (
            <span className='absolute inset-0 m-auto h-[10px] w-[10px] rounded-pill bg-primary' />
          )}
        </span>
      </span>
      <span className='flex min-w-0 flex-col gap-0.5'>
        <span className='text-[14px] leading-[22px] text-fg'>{label}</span>
        {description && (
          <span className='text-[12px] leading-[1.6] text-fg-muted'>{description}</span>
        )}
      </span>
    </label>
  );
}
