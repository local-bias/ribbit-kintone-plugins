import { FormSection, Radio, RadioGroup, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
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

const isOverwriteMode = (value: string): value is OverwriteMode =>
  value === 'always' || value === 'emptyOnly';

export const BehaviorSection: FC = () => {
  const [normalizeInput, setNormalizeInput] = useAtom(normalizeInputAtom);
  const [writeBackNormalizedInput, setWriteBackNormalizedInput] = useAtom(
    writeBackNormalizedInputAtom
  );
  const [validateCheckDigit, setValidateCheckDigit] = useAtom(validateCheckDigitAtom);
  const [setFieldErrorOnInvalidInput, setSetFieldErrorOnInvalidInput] = useAtom(
    setFieldErrorOnInvalidInputAtom
  );
  const [overwriteMode, setOverwriteMode] = useAtom(overwriteModeAtom);
  const [clearOnNotFound, setClearOnNotFound] = useAtom(clearOnNotFoundAtom);
  const [warnOnInvalidInvoice, setWarnOnInvalidInvoice] = useAtom(warnOnInvalidInvoiceAtom);
  const [warnOnClosedCorporation, setWarnOnClosedCorporation] = useAtom(
    warnOnClosedCorporationAtom
  );

  return (
    <FormSection title={t('config.condition.section.behavior')}>
      <Stack gap='md'>
        <Stack gap='xs'>
          <SwitchRow
            checked={normalizeInput}
            onCheckedChange={setNormalizeInput}
            label={t('config.condition.normalizeInput.label')}
          />
          {normalizeInput && (
            <div className='pl-6'>
              <SwitchRow
                checked={writeBackNormalizedInput}
                onCheckedChange={setWriteBackNormalizedInput}
                label={t('config.condition.writeBackNormalized.label')}
              />
            </div>
          )}
          <SwitchRow
            checked={validateCheckDigit}
            onCheckedChange={setValidateCheckDigit}
            label={t('config.condition.validateCheckDigit.label')}
          />
          <SwitchRow
            checked={setFieldErrorOnInvalidInput}
            onCheckedChange={setSetFieldErrorOnInvalidInput}
            label={t('config.condition.setFieldError.label')}
          />
        </Stack>

        <Stack gap='xs'>
          <div className='text-sm font-semibold text-fg'>
            {t('config.condition.overwriteMode.label')}
          </div>
          <RadioGroup
            value={overwriteMode}
            onValueChange={(value) => {
              if (isOverwriteMode(value)) {
                setOverwriteMode(value);
              }
            }}
            aria-label={t('config.condition.overwriteMode.label')}
          >
            <Radio value='always' label={t('config.condition.overwriteMode.always')} />
            <Radio value='emptyOnly' label={t('config.condition.overwriteMode.emptyOnly')} />
          </RadioGroup>
        </Stack>

        <Stack gap='xs'>
          <SwitchRow
            checked={clearOnNotFound}
            onCheckedChange={setClearOnNotFound}
            label={t('config.condition.clearOnNotFound.label')}
          />
          <SwitchRow
            checked={warnOnInvalidInvoice}
            onCheckedChange={setWarnOnInvalidInvoice}
            label={t('config.condition.warnOnInvalidInvoice.label')}
          />
          <SwitchRow
            checked={warnOnClosedCorporation}
            onCheckedChange={setWarnOnClosedCorporation}
            label={t('config.condition.warnOnClosedCorporation.label')}
          />
        </Stack>
      </Stack>
    </FormSection>
  );
};
