import { type MouseEvent, useId } from 'react';
import { cn } from '../../lib/cn';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** クリック時に先に呼ばれるフック。`event.preventDefault()` するとトグルを中止する */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  label?: string;
  description?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
}

/**
 * 丸みのあるピル型スイッチ（`role="switch"`）。
 */
export function Switch({
  checked,
  onCheckedChange,
  onClick,
  label,
  description,
  size = 'md',
  disabled = false,
  id: idProp,
  'aria-label': ariaLabel,
}: SwitchProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const isSmall = size === 'sm';

  const button = (
    <button
      id={id}
      type='button'
      role='switch'
      aria-checked={checked}
      aria-label={!label ? ariaLabel : undefined}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          onCheckedChange(!checked);
        }
      }}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center rounded-pill border p-0',
        isSmall ? 'h-5 w-9' : 'h-6.5 w-11.5',
        'motion-safe:transition-[background-color,border-color] duration-150 ease-[var(--rb-ease)]',
        'hover:enabled:border-primary-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'disabled:cursor-not-allowed disabled:opacity-45',
        checked ? 'border-primary bg-primary' : 'border-border bg-surface-hover'
      )}
    >
      <span
        aria-hidden='true'
        className={cn(
          'pointer-events-none block rounded-pill bg-white',
          isSmall ? 'size-3.5' : 'size-5',
          'shadow-elev-thumb',
          'motion-safe:transition-transform duration-150 ease-[var(--rb-ease)]',
          isSmall
            ? checked
              ? 'translate-x-4.5'
              : 'translate-x-0.5'
            : checked
              ? 'translate-x-5.5'
              : 'translate-x-0.5'
        )}
      />
    </button>
  );

  if (!label) {
    return button;
  }

  return (
    <div className='inline-flex items-start gap-3'>
      {button}
      <label
        htmlFor={id}
        className={cn(
          'flex flex-col gap-0.5 select-none',
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
        )}
      >
        <span className='text-md font-medium text-fg leading-6.5'>{label}</span>
        {description && <span className='text-xs leading-[1.6] text-fg-muted'>{description}</span>}
      </label>
    </div>
  );
}

export interface SwitchRowProps extends Omit<SwitchProps, 'aria-label'> {
  label: string;
}

/**
 * 設定画面でスイッチ項目を 1 行のパネルとして配置するためのコンポーネント。
 */
export function SwitchRow({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id: idProp,
}: SwitchRowProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-6 rounded-surface border border-hairline bg-surface px-5 py-4.5',
        'motion-safe:transition-colors duration-150 ease-[var(--rb-ease)]',
        !disabled && 'hover:border-border hover:bg-bg-subtle'
      )}
    >
      <label
        htmlFor={id}
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-0.5 select-none',
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
        )}
      >
        <span className='text-md font-semibold text-fg'>{label}</span>
        {description && <span className='text-xs leading-[1.6] text-fg-muted'>{description}</span>}
      </label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={label}
      />
    </div>
  );
}
