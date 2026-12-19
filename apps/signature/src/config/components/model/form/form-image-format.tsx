import { Badge, Inline, SelectField, SliderField, Stack } from '@repo/design-system';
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

const FORMAT_OPTIONS = IMAGE_FORMAT_LIST.map((fmt) => ({
  value: fmt,
  label: FORMAT_LABEL_MAP[fmt],
}));

const ImageFormatForm: FC = () => {
  const [format, setFormat] = useAtom(imageFormatAtom);
  const [quality, setQuality] = useAtom(imageQualityAtom);
  const [backgroundMode, setBackgroundMode] = useAtom(backgroundModeAtom);
  const supportList = useAtomValue(formatSupportListAtom);

  const qualityPercent = Math.round(quality * 100);
  const isLossyFormat = format !== 'png';
  const isJpeg = format === 'jpeg';

  const backgroundOptions = BACKGROUND_MODE_LIST.map((mode) => ({
    value: mode,
    label:
      mode === 'white'
        ? t('config.form.backgroundMode.white')
        : t('config.form.backgroundMode.transparent'),
  }));

  return (
    <Stack gap='md'>
      <Inline gap='md' align='start'>
        <SelectField
          label={t('config.form.imageFormat.label')}
          value={format}
          width='sm'
          options={FORMAT_OPTIONS}
          onChange={(e) => setFormat(e.target.value as ImageFormat)}
        />

        <SelectField
          label={t('config.form.backgroundMode.label')}
          value={isJpeg ? 'white' : backgroundMode}
          disabled={isJpeg}
          width='md'
          options={backgroundOptions}
          helperText={isJpeg ? t('config.form.backgroundMode.jpegNote') : undefined}
          onChange={(e) => setBackgroundMode(e.target.value as BackgroundMode)}
        />
      </Inline>

      {isLossyFormat && (
        <SliderField
          label={t('config.form.imageQuality.label')}
          value={qualityPercent}
          min={10}
          max={100}
          step={5}
          formatValue={(v) => `${v}%`}
          helperText={t('config.form.imageQuality.helper')}
          width='lg'
          onValueChange={(value) => setQuality(Math.round(value) / 100)}
        />
      )}

      <Stack gap='xs'>
        <span className='text-xs text-fg-muted'>{t('config.form.imageFormat.supportHeading')}</span>
        <Inline gap='xs'>
          {supportList.map((item) => (
            <Badge key={item.format} tone={item.supported ? 'success' : 'destructive'}>
              {`${item.label}: ${
                item.supported
                  ? t('config.form.imageFormat.supported')
                  : t('config.form.imageFormat.unsupported')
              }`}
            </Badge>
          ))}
        </Inline>
      </Stack>
    </Stack>
  );
};

export default ImageFormatForm;
