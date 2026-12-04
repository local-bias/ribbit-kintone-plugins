import { MenuItem, Slider, TextField, Typography } from '@mui/material';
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

  return (
    <div className='flex flex-col gap-5'>
      <TextField
        select
        label={t('config.form.defaultPenColor.label')}
        value={penColor}
        onChange={(e) => setPenColor(e.target.value)}
        sx={{ width: 200 }}
      >
        {PEN_COLOR_PRESETS.map((preset) => (
          <MenuItem key={preset.id} value={preset.value}>
            <span className='inline-flex items-center gap-2'>
              <span
                style={{
                  display: 'inline-block',
                  width: 14,
                  height: 14,
                  borderRadius: '9999px',
                  backgroundColor: preset.value,
                  border: '1px solid rgba(0,0,0,0.15)',
                }}
              />
              {t(preset.i18nKey)}
            </span>
          </MenuItem>
        ))}
      </TextField>

      <div className='grid max-w-2xl grid-cols-1 gap-6 sm:grid-cols-2'>
        <div>
          <Typography variant='body2' color='text.secondary' gutterBottom>
            {t('config.form.defaultPenWidth.label')}: {penWidth}px
          </Typography>
          <Slider
            value={penWidth}
            min={1}
            max={12}
            step={0.5}
            valueLabelDisplay='auto'
            valueLabelFormat={(v) => `${v}px`}
            onChange={(_, value) => {
              if (typeof value === 'number') {
                setPenWidth(value);
              }
            }}
          />
        </div>

        <div>
          <Typography variant='body2' color='text.secondary' gutterBottom>
            {t('config.form.canvasHeight.label')}: {canvasHeight}px
          </Typography>
          <Slider
            value={canvasHeight}
            min={120}
            max={600}
            step={10}
            valueLabelDisplay='auto'
            valueLabelFormat={(v) => `${v}px`}
            onChange={(_, value) => {
              if (typeof value === 'number') {
                setCanvasHeight(value);
              }
            }}
          />
        </div>
      </div>

      <TextField
        label={t('config.form.placeholderText.label')}
        placeholder={t('config.form.placeholderText.placeholder')}
        value={placeholderText}
        onChange={(e) => setPlaceholderText(e.target.value)}
        sx={{ width: 380, maxWidth: '100%' }}
      />
    </div>
  );
};

export default PadAppearanceForm;
