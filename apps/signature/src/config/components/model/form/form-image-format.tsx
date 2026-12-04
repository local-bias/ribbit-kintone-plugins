import { Chip, MenuItem, Slider, TextField, Typography } from '@mui/material';
import { atom, useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { FORMAT_LABEL_MAP, getFormatSupportList } from '@/lib/image';
import {
  BACKGROUND_MODE_LIST,
  type BackgroundMode,
  IMAGE_FORMAT_LIST,
  type ImageFormat,
} from '@/schema/image';

const imageFormatAtom = getConditionPropertyAtom('imageFormat');
const imageQualityAtom = getConditionPropertyAtom('imageQuality');
const backgroundModeAtom = getConditionPropertyAtom('backgroundMode');

const formatSupportListAtom = atom(() => getFormatSupportList());

const ImageFormatForm: FC = () => {
  const [format, setFormat] = useAtom(imageFormatAtom);
  const [quality, setQuality] = useAtom(imageQualityAtom);
  const [backgroundMode, setBackgroundMode] = useAtom(backgroundModeAtom);
  const supportList = useAtomValue(formatSupportListAtom);

  const qualityPercent = Math.round(quality * 100);
  const isLossyFormat = format !== 'png';
  const isJpeg = format === 'jpeg';

  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-wrap items-start gap-4'>
        <TextField
          select
          label={t('config.form.imageFormat.label')}
          value={format}
          onChange={(e) => setFormat(e.target.value as ImageFormat)}
          sx={{ width: 200 }}
        >
          {IMAGE_FORMAT_LIST.map((fmt) => (
            <MenuItem key={fmt} value={fmt}>
              {FORMAT_LABEL_MAP[fmt]}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          label={t('config.form.backgroundMode.label')}
          value={isJpeg ? 'white' : backgroundMode}
          disabled={isJpeg}
          onChange={(e) => setBackgroundMode(e.target.value as BackgroundMode)}
          helperText={isJpeg ? t('config.form.backgroundMode.jpegNote') : undefined}
          sx={{ width: 300, maxWidth: '100%' }}
        >
          {BACKGROUND_MODE_LIST.map((mode) => (
            <MenuItem key={mode} value={mode}>
              {mode === 'white'
                ? t('config.form.backgroundMode.white')
                : t('config.form.backgroundMode.transparent')}
            </MenuItem>
          ))}
        </TextField>
      </div>

      {isLossyFormat && (
        <div className='max-w-md'>
          <Typography variant='body2' color='text.secondary' gutterBottom>
            {t('config.form.imageQuality.label')}: {qualityPercent}%
          </Typography>
          <Slider
            value={qualityPercent}
            min={10}
            max={100}
            step={5}
            valueLabelDisplay='auto'
            valueLabelFormat={(v) => `${v}%`}
            onChange={(_, value) => {
              if (typeof value === 'number') {
                setQuality(Math.round(value) / 100);
              }
            }}
          />
          <Typography variant='caption' color='text.secondary'>
            {t('config.form.imageQuality.helper')}
          </Typography>
        </div>
      )}

      <div>
        <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mb: 1 }}>
          {t('config.form.imageFormat.supportHeading')}
        </Typography>
        <div className='flex flex-wrap gap-2'>
          {supportList.map((item) => (
            <Chip
              key={item.format}
              size='small'
              variant='outlined'
              color={item.supported ? 'success' : 'error'}
              label={`${item.label}: ${
                item.supported
                  ? t('config.form.imageFormat.supported')
                  : t('config.form.imageFormat.unsupported')
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ImageFormatForm;
