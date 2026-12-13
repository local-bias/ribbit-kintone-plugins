import { Check } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { cn } from '../../lib/cn';

interface Preset {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface PresetPickerProps<T extends Preset> {
  'aria-label': string;
  options: readonly T[];
  /** 個別に調整した値がどのプリセットにも一致しない場合は null。 */
  selectedId: string | null;
  onSelect: (preset: T) => void;
  /** ラベルと並べる装飾用の見本。操作可能な要素は含めない。 */
  renderPreview: (preset: T) => ReactNode;
  disabled?: boolean;
}

/** 配色・書式など、適用結果を見比べて選ぶ単一選択。 */
export function PresetPicker<T extends Preset>({
  'aria-label': ariaLabel,
  options,
  selectedId,
  onSelect,
  renderPreview,
  disabled = false,
}: PresetPickerProps<T>) {
  const name = useId();
  return (
    <div
      role='radiogroup'
      aria-label={ariaLabel}
      className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(26%,--spacing(35))),1fr))] gap-2'
    >
      {options.map((preset) => {
        const selected = selectedId === preset.id;
        const unavailable = disabled || preset.disabled;
        return (
          <label
            key={preset.id}
            className={cn(
              'relative flex min-w-0 select-none',
              unavailable ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            )}
          >
            <input
              type='radio'
              className='peer sr-only'
              name={name}
              value={preset.id}
              checked={selected}
              disabled={unavailable}
              onChange={() => onSelect(preset)}
            />
            <span
              className={cn(
                'grid w-full grid-cols-[auto_1fr_--spacing(4)] items-center gap-2 rounded-control border px-2.5 py-2',
                'motion-safe:transition-colors duration-150 ease-[var(--rb-ease)]',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-primary',
                selected
                  ? 'border-primary bg-primary-wash text-primary'
                  : 'border-hairline bg-surface text-fg-body',
                !selected && !unavailable && 'hover:border-border-strong hover:bg-surface-subtle'
              )}
            >
              <span aria-hidden='true'>{renderPreview(preset)}</span>
              <span className='text-sm font-medium leading-5 wrap-anywhere'>{preset.label}</span>
              {selected && <Check aria-hidden='true' className='size-4' strokeWidth={2.5} />}
            </span>
          </label>
        );
      })}
    </div>
  );
}
