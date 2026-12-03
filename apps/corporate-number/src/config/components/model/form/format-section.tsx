import { Typography } from '@mui/material';
import { JotaiRadio } from '@repo/jotai';
import { PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type {
  AddressNumberStyle,
  FullAddressSeparator,
  KanaStyle,
  PostCodeFormat,
} from '@/schema/plugin-config';

const postCodeFormatAtom = getConditionPropertyAtom('postCodeFormat');
const addressNumberStyleAtom = getConditionPropertyAtom('addressNumberStyle');
const fullAddressSeparatorAtom = getConditionPropertyAtom('fullAddressSeparator');
const kanaStyleAtom = getConditionPropertyAtom('kanaStyle');

export const FormatSection: FC = () => {
  const postCodeOptions: { label: string; value: PostCodeFormat }[] = [
    { label: t('config.condition.postCodeFormat.withHyphen'), value: 'withHyphen' },
    { label: t('config.condition.postCodeFormat.withoutHyphen'), value: 'withoutHyphen' },
  ];

  const addressStyleOptions: { label: string; value: AddressNumberStyle }[] = [
    { label: t('config.condition.addressNumberStyle.halfWidth'), value: 'halfWidth' },
    { label: t('config.condition.addressNumberStyle.asIs'), value: 'asIs' },
  ];

  const separatorOptions: { label: string; value: FullAddressSeparator }[] = [
    { label: t('config.condition.fullAddressSeparator.none'), value: 'none' },
    { label: t('config.condition.fullAddressSeparator.halfSpace'), value: 'halfSpace' },
    { label: t('config.condition.fullAddressSeparator.fullSpace'), value: 'fullSpace' },
  ];

  const kanaOptions: { label: string; value: KanaStyle }[] = [
    { label: t('config.condition.kanaStyle.fullWidth'), value: 'fullWidth' },
    { label: t('config.condition.kanaStyle.halfWidth'), value: 'halfWidth' },
  ];

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.condition.section.format')}</PluginFormTitle>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
        <JotaiRadio<PostCodeFormat>
          atom={postCodeFormatAtom}
          label={t('config.condition.postCodeFormat.label')}
          options={postCodeOptions}
          width={320}
        />
        <JotaiRadio<AddressNumberStyle>
          atom={addressNumberStyleAtom}
          label={t('config.condition.addressNumberStyle.label')}
          options={addressStyleOptions}
          width={320}
        />
        <JotaiRadio<FullAddressSeparator>
          atom={fullAddressSeparatorAtom}
          label={t('config.condition.fullAddressSeparator.label')}
          options={separatorOptions}
          width={320}
        />
        <div className='flex flex-col gap-1'>
          <JotaiRadio<KanaStyle>
            atom={kanaStyleAtom}
            label={t('config.condition.kanaStyle.label')}
            options={kanaOptions}
            width={320}
          />
          <Typography variant='caption' color='text.secondary'>
            {t('config.condition.kanaNote')}
          </Typography>
        </div>
      </div>
    </PluginFormSection>
  );
};
