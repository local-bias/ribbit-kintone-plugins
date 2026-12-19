import { FormSection, Radio, RadioGroup, Stack } from '@repo/design-system';
import { useAtom } from 'jotai';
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

const isPostCodeFormat = (value: string): value is PostCodeFormat =>
  value === 'withHyphen' || value === 'withoutHyphen';
const isAddressNumberStyle = (value: string): value is AddressNumberStyle =>
  value === 'halfWidth' || value === 'asIs';
const isFullAddressSeparator = (value: string): value is FullAddressSeparator =>
  value === 'none' || value === 'halfSpace' || value === 'fullSpace';
const isKanaStyle = (value: string): value is KanaStyle =>
  value === 'fullWidth' || value === 'halfWidth';

export const FormatSection: FC = () => {
  const [postCodeFormat, setPostCodeFormat] = useAtom(postCodeFormatAtom);
  const [addressNumberStyle, setAddressNumberStyle] = useAtom(addressNumberStyleAtom);
  const [fullAddressSeparator, setFullAddressSeparator] = useAtom(fullAddressSeparatorAtom);
  const [kanaStyle, setKanaStyle] = useAtom(kanaStyleAtom);

  return (
    <FormSection title={t('config.condition.section.format')}>
      <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.postCodeFormat.label')}
          </div>
          <RadioGroup
            value={postCodeFormat}
            onValueChange={(value) => {
              if (isPostCodeFormat(value)) setPostCodeFormat(value);
            }}
            aria-label={t('config.condition.postCodeFormat.label')}
          >
            <Radio value='withHyphen' label={t('config.condition.postCodeFormat.withHyphen')} />
            <Radio
              value='withoutHyphen'
              label={t('config.condition.postCodeFormat.withoutHyphen')}
            />
          </RadioGroup>
        </Stack>

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.addressNumberStyle.label')}
          </div>
          <RadioGroup
            value={addressNumberStyle}
            onValueChange={(value) => {
              if (isAddressNumberStyle(value)) setAddressNumberStyle(value);
            }}
            aria-label={t('config.condition.addressNumberStyle.label')}
          >
            <Radio value='halfWidth' label={t('config.condition.addressNumberStyle.halfWidth')} />
            <Radio value='asIs' label={t('config.condition.addressNumberStyle.asIs')} />
          </RadioGroup>
        </Stack>

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.fullAddressSeparator.label')}
          </div>
          <RadioGroup
            value={fullAddressSeparator}
            onValueChange={(value) => {
              if (isFullAddressSeparator(value)) setFullAddressSeparator(value);
            }}
            aria-label={t('config.condition.fullAddressSeparator.label')}
          >
            <Radio value='none' label={t('config.condition.fullAddressSeparator.none')} />
            <Radio value='halfSpace' label={t('config.condition.fullAddressSeparator.halfSpace')} />
            <Radio value='fullSpace' label={t('config.condition.fullAddressSeparator.fullSpace')} />
          </RadioGroup>
        </Stack>

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.kanaStyle.label')}
          </div>
          <RadioGroup
            value={kanaStyle}
            onValueChange={(value) => {
              if (isKanaStyle(value)) setKanaStyle(value);
            }}
            aria-label={t('config.condition.kanaStyle.label')}
          >
            <Radio value='fullWidth' label={t('config.condition.kanaStyle.fullWidth')} />
            <Radio value='halfWidth' label={t('config.condition.kanaStyle.halfWidth')} />
          </RadioGroup>
          <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
            {t('config.condition.kanaNote')}
          </p>
        </Stack>
      </div>
    </FormSection>
  );
};
