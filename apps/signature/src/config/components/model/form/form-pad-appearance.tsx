import { PresetPicker, SliderField, Stack, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { PEN_COLOR_PRESETS } from '@/lib/signature-stroke';

const defaultPenColorAtom = getConditionPropertyAtom('defaultPenColor');
const defaultPenWidthAtom = getConditionPropertyAtom('defaultPenWidth');
const canvasHeightAtom = getConditionPropertyAtom('canvasHeight');
const placeholderTextAtom = getConditionPropertyAtom('placeholderText');

const PadAppearanceForm: FC = () => {
  const [penColor, setPenColor] = useAtom(defaultPenColorAtom);
  const [penWidth, setPenWidth] = useAtom(defaultPenWidthAtom);
  const [canvasHeight, setCanvasHeight] = useAtom(canvasHeightAtom);
  const [placeholderText, setPlaceholderText] = useAtom(placeholderTextAtom);

  const colorOptions = PEN_COLOR_PRESETS.map((preset) => ({
    id: preset.id,
    label: t(preset.i18nKey),
    value: preset.value,
  }));
  const selectedColorId = colorOptions.find((opt) => opt.value === penColor)?.id ?? null;

  return (
    <Stack gap='md'>
      <Stack gap='xs'>
        <span className='text-sm font-medium text-fg'>
          {t('config.form.defaultPenColor.label')}
        </span>
        <PresetPicker
          aria-label={t('config.form.defaultPenColor.label')}
          options={colorOptions}
          selectedId={selectedColorId}
          onSelect={(preset) => setPenColor(preset.value)}
          renderPreview={(preset) => (
            <span
              className='block size-3.5 rounded-pill border border-border'
              style={{ backgroundColor: preset.value }}
            />
          )}
        />
      </Stack>

      <div className='grid max-w-2xl grid-cols-1 gap-6 sm:grid-cols-2'>
        <SliderField
          label={t('config.form.defaultPenWidth.label')}
          value={penWidth}
          min={1}
          max={12}
          step={0.5}
          formatValue={(v) => `${v}px`}
          width='full'
          onValueChange={setPenWidth}
        />

        <SliderField
          label={t('config.form.canvasHeight.label')}
          value={canvasHeight}
          min={120}
          max={600}
          step={10}
          formatValue={(v) => `${v}px`}
          width='full'
          onValueChange={setCanvasHeight}
        />
      </div>

      <TextField
        label={t('config.form.placeholderText.label')}
        placeholder={t('config.form.placeholderText.placeholder')}
        value={placeholderText}
        onChange={(e) => setPlaceholderText(e.target.value)}
        width='lg'
      />
    </Stack>
  );
};

export default PadAppearanceForm;
