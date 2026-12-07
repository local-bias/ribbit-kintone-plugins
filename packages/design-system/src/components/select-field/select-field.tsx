import { ChevronDown } from 'lucide-react';
import { type ReactNode, type SelectHTMLAttributes, useId } from 'react';
import { cn } from '../../lib/cn';
import type { FieldWidth } from '../text-field';

const WIDTH_CLASS: Record<FieldWidth, string> = {
  xs: 'w-[120px]',
  sm: 'w-[180px]',
  md: 'w-[260px]',
  lg: 'w-[360px] max-w-full',
  full: 'w-full',
};

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className' | 'style' | 'size'> {
  label: string;
  helperText?: string;
  error?: string;
  width?: FieldWidth;
  options?: readonly SelectOption[];
  children?: ReactNode;
}

/**
 * MUI Outlined 風のフローティングラベル付きセレクト入力。
 * ネイティブ `<select>` を使用するため Shadow Root 内でも IME・OS 操作・アクセシビリティが安定する。
 */
export function SelectField({
  id: idProp,
  label,
  helperText,
  error,
  width = 'full',
  options,
  children,
  ...rest
}: SelectFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const messageId = `${id}-message`;
  const hasError = Boolean(error);

  return (
    <div className={cn('flex flex-col gap-[6px]', WIDTH_CLASS[width])}>
      <div className='rb-outlined' data-invalid={hasError ? 'true' : undefined} data-shrink='true'>
        <select
          id={id}
          aria-invalid={hasError || undefined}
          aria-describedby={error || helperText ? messageId : undefined}
          className='rb-outlined-select'
          {...rest}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <label htmlFor={id} className='rb-outlined-label'>
          {label}
        </label>
        <span
          className='pointer-events-none absolute top-1/2 right-[14px] inline-flex -translate-y-1/2 text-fg-muted'
          aria-hidden='true'
        >
          <ChevronDown className='h-4 w-4' strokeWidth={1.75} />
        </span>
      </div>
      {error ? (
        <p id={messageId} className='m-0 pl-1 text-[12px] font-medium text-destructive-fg-soft'>
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className='m-0 pl-1 text-[12px] leading-[1.6] text-fg-muted'>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
