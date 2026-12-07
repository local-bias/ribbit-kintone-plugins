import { useId } from 'react';
import { cn } from '../../lib/cn';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
}

/**
 * 丸みのあるピル型スイッチ（`role="switch"`）。
 * ホバー時にブルーウォッシュハローを表示する。
 */
export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id: idProp,
  'aria-label': ariaLabel,
}: SwitchProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  const button = (
    <button
      id={id}
      type='button'
      role='switch'
      aria-checked={checked}
      aria-label={!label ? ariaLabel : undefined}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-pill border p-0',
        'transition-[background-color,border-color,box-shadow] duration-150 ease-[var(--rb-ease)]',
        'hover:enabled:shadow-[0_0_0_4px_var(--rb-primary-wash)]',
        'focus-visible:outline-none focus-visible:shadow-[0_0_0_4px_var(--rb-ring)]',
        'disabled:cursor-not-allowed disabled:opacity-45',
        checked ? 'border-primary bg-primary' : 'border-border bg-surface-hover'
      )}
    >
      <span
        aria-hidden='true'
        className={cn(
          'pointer-events-none block h-[20px] w-[20px] rounded-pill bg-white',
          'shadow-[var(--rb-elevation-thumb)]',
          'transition-transform duration-150 ease-[var(--rb-ease)]',
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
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
        <span className='text-[14px] font-medium text-fg leading-[26px]'>{label}</span>
        {description && (
          <span className='text-[12px] leading-[1.6] text-fg-muted'>{description}</span>
        )}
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
        'flex items-center justify-between gap-6 rounded-surface border border-hairline bg-surface px-5 py-[18px] shadow-elev-1',
        'transition-[border-color,box-shadow] duration-150 ease-[var(--rb-ease)]',
        !disabled && 'hover:border-border hover:shadow-elev-2'
      )}
    >
      <label
        htmlFor={id}
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-0.5 select-none',
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
        )}
      >
        <span className='text-[14px] font-semibold text-fg'>{label}</span>
        {description && (
          <span className='text-[12px] leading-[1.6] text-fg-muted'>{description}</span>
        )}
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
