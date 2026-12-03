import { JotaiRadio, JotaiSwitch } from '@repo/jotai';
import { PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { OverwriteMode } from '@/schema/plugin-config';

const normalizeInputAtom = getConditionPropertyAtom('normalizeInput');
const writeBackNormalizedInputAtom = getConditionPropertyAtom('writeBackNormalizedInput');
const validateCheckDigitAtom = getConditionPropertyAtom('validateCheckDigit');
const setFieldErrorOnInvalidInputAtom = getConditionPropertyAtom('setFieldErrorOnInvalidInput');
const overwriteModeAtom = getConditionPropertyAtom('overwriteMode');
const clearOnNotFoundAtom = getConditionPropertyAtom('clearOnNotFound');
const warnOnInvalidInvoiceAtom = getConditionPropertyAtom('warnOnInvalidInvoice');
const warnOnClosedCorporationAtom = getConditionPropertyAtom('warnOnClosedCorporation');

export const BehaviorSection: FC = () => {
  const normalizeInput = useAtomValue(normalizeInputAtom);

  const overwriteOptions: { label: string; value: OverwriteMode }[] = [
    { label: t('config.condition.overwriteMode.always'), value: 'always' },
    { label: t('config.condition.overwriteMode.emptyOnly'), value: 'emptyOnly' },
  ];

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.condition.section.behavior')}</PluginFormTitle>

      <div className='flex flex-col gap-3'>
        <div className='flex flex-col gap-1'>
          <JotaiSwitch
            atom={normalizeInputAtom}
            label={t('config.condition.normalizeInput.label')}
          />
          {normalizeInput && (
            <div className='pl-6'>
              <JotaiSwitch
                atom={writeBackNormalizedInputAtom}
                label={t('config.condition.writeBackNormalized.label')}
              />
            </div>
          )}
          <JotaiSwitch
            atom={validateCheckDigitAtom}
            label={t('config.condition.validateCheckDigit.label')}
          />
          <JotaiSwitch
            atom={setFieldErrorOnInvalidInputAtom}
            label={t('config.condition.setFieldError.label')}
          />
        </div>

        <div className='mt-2'>
          <JotaiRadio<OverwriteMode>
            atom={overwriteModeAtom}
            label={t('config.condition.overwriteMode.label')}
            options={overwriteOptions}
            width={480}
          />
        </div>

        <div className='flex flex-col gap-1 mt-1'>
          <JotaiSwitch
            atom={clearOnNotFoundAtom}
            label={t('config.condition.clearOnNotFound.label')}
          />
          <JotaiSwitch
            atom={warnOnInvalidInvoiceAtom}
            label={t('config.condition.warnOnInvalidInvoice.label')}
          />
          <JotaiSwitch
            atom={warnOnClosedCorporationAtom}
            label={t('config.condition.warnOnClosedCorporation.label')}
          />
        </div>
      </div>
    </PluginFormSection>
  );
};
