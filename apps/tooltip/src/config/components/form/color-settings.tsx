import {
  Button,
  ColorField,
  FormSection,
  normalizeHexColor,
  PresetPicker,
} from '@repo/design-system';
import { ArrowLeftRight } from 'lucide-react';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { TOOLTIP_COLOR_PRESETS } from '@/lib/tooltip-presets';
import type { TooltipDesign } from '@/schema/plugin-config';

type Colors = Pick<TooltipDesign, 'backgroundColor' | 'foregroundColor' | 'iconColor'>;

export function ColorSettings({
  design,
  onChange,
}: {
  design: TooltipDesign;
  onChange: (colors: Partial<Colors>) => void;
}) {
  const backgroundColor = normalizeHexColor(design.backgroundColor);
  const foregroundColor = normalizeHexColor(design.foregroundColor);
  const iconColor = normalizeHexColor(design.iconColor);
  const selected = TOOLTIP_COLOR_PRESETS.find(
    (preset) =>
      preset.backgroundColor === backgroundColor &&
      preset.foregroundColor === foregroundColor &&
      preset.iconColor === iconColor
  );
  const showIcon = design.type === 'icon';

  return (
    <FormSection
      title='配色'
      description='プリセットを選ぶと、背景・文字・アイコンの色がまとめて変わります。'
    >
      <PresetPicker
        aria-label='配色プリセット'
        options={TOOLTIP_COLOR_PRESETS}
        selectedId={selected?.id ?? null}
        onSelect={({ backgroundColor, foregroundColor, iconColor }) =>
          onChange({ backgroundColor, foregroundColor, iconColor })
        }
        renderPreview={(preset) => (
          <span
            className='grid h-8 w-10 place-items-center rounded-control border border-border text-md font-medium forced-color-adjust-none'
            style={{ backgroundColor: preset.backgroundColor, color: preset.foregroundColor }}
          >
            Aa
          </span>
        )}
      />
      <div className='grid grid-cols-[repeat(auto-fit,minmax(min(100%,--spacing(41)),1fr))] items-start gap-x-2 gap-y-5'>
        <ColorField
          size='sm'
          label='背景色'
          value={design.backgroundColor}
          onValueChange={(backgroundColor) => onChange({ backgroundColor })}
        />
        <ColorField
          size='sm'
          label='テキストの色'
          value={design.foregroundColor}
          onValueChange={(foregroundColor) => onChange({ foregroundColor })}
        />
        {showIcon && (
          <ColorField
            size='sm'
            label='アイコンの色'
            value={design.iconColor}
            onValueChange={(iconColor) => onChange({ iconColor })}
          />
        )}
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4'>
        <div aria-hidden='true' className='flex flex-wrap items-center gap-2'>
          <span className='text-sm text-fg-body'>顧客番号</span>
          {showIcon ? (
            <TooltipIcon iconType={design.iconType} iconColor={iconColor ?? 'currentColor'} />
          ) : (
            <span>{design.emoji}</span>
          )}
          <span
            className='rounded-control border border-hairline px-3 py-1.5 text-xs leading-[1.5]'
            style={{ backgroundColor, color: foregroundColor }}
          >
            半角数字で入力してください。
          </span>
        </div>
        <Button
          size='sm'
          variant='ghost'
          startIcon={<ArrowLeftRight className='size-4' />}
          disabled={!backgroundColor || !foregroundColor || backgroundColor === foregroundColor}
          onClick={() =>
            onChange({
              backgroundColor: design.foregroundColor,
              foregroundColor: design.backgroundColor,
            })
          }
        >
          背景と文字の色を入れ替え
        </Button>
      </div>
    </FormSection>
  );
}
