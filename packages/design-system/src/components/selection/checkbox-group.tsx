import { Checkbox } from './selection';

export interface CheckboxGroupProps<T extends string> {
  'aria-label': string;
  value: readonly T[];
  onValueChange: (value: T[]) => void;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  selectAllLabel: string;
  disabled?: boolean;
}

/** 一括操作と件数は変更可能な候補のみを対象とし、対象外の値は保持する。 */
export function CheckboxGroup<T extends string>({
  'aria-label': ariaLabel,
  value,
  onValueChange,
  options,
  selectAllLabel,
  disabled = false,
}: CheckboxGroupProps<T>) {
  const selected = new Set(value);
  const available = options.filter((option) => !option.disabled).map((option) => option.value);
  const count = available.filter((item) => selected.has(item)).length;
  const all = count > 0 && count === available.length;

  function change(items: readonly T[], checked: boolean) {
    const next = new Set(value);
    for (const item of items) {
      if (checked) next.add(item);
      else next.delete(item);
    }
    onValueChange([...next]);
  }

  return (
    <fieldset aria-label={ariaLabel} className='flex min-w-0 flex-col gap-3'>
      <div className='flex items-center gap-3 border-b border-hairline pb-3'>
        <Checkbox
          label={<span className='font-medium'>{selectAllLabel}</span>}
          checked={all}
          indeterminate={count > 0 && !all}
          disabled={disabled || available.length === 0}
          onCheckedChange={(checked) => change(available, checked)}
        />
        <span aria-live='polite' aria-atomic='true' className='text-sm text-fg-muted tabular-nums'>
          {count} / {available.length}
        </span>
      </div>
      <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,--spacing(39)),1fr))] gap-3 wrap-anywhere'>
        {options.map((option) => (
          <Checkbox
            key={option.value}
            label={option.label}
            checked={selected.has(option.value)}
            disabled={disabled || option.disabled}
            onCheckedChange={(checked) => change([option.value], checked)}
          />
        ))}
      </div>
    </fieldset>
  );
}
