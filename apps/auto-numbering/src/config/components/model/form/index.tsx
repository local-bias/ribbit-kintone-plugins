import {
  Alert,
  FieldCombobox,
  FormSection,
  NumberField,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { dateFieldsAtom, numberFieldsAtom } from '@/config/states/kintone';
import {
  getConditionPropertyAtom,
  pluginConditionsAtom,
  selectedConditionIdAtom,
} from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import {
  formatNumber,
  hasPeriodIdentifier,
  type ResetUnit,
  toDateParts,
  validateTemplate,
} from '@/lib/numbering';
import DeleteButton from './condition-delete-button';

const memoAtom = getConditionPropertyAtom('memo');
const fieldCodeAtom = getConditionPropertyAtom('fieldCode');
const templateAtom = getConditionPropertyAtom('template');
const digitsAtom = getConditionPropertyAtom('digits');
const resetAtom = getConditionPropertyAtom('reset');
const fiscalStartMonthAtom = getConditionPropertyAtom('fiscalStartMonth');
const baseDateFieldCodeAtom = getConditionPropertyAtom('baseDateFieldCode');
const lockFieldAtom = getConditionPropertyAtom('lockField');
const showBulkButtonAtom = getConditionPropertyAtom('showBulkButton');

const lang = LANGUAGE === 'en' ? 'en' : 'ja';

const MemoSection: FC = () => {
  const [memo, setMemo] = useAtom(memoAtom);
  return (
    <FormSection
      title={t('config.form.section.basic')}
      description={t('config.form.description.memo')}
    >
      <TextField
        label={t('config.condition.memo.label')}
        value={memo}
        onChange={(event) => setMemo(event.target.value)}
        width='md'
      />
    </FormSection>
  );
};

const FieldContent: FC = () => {
  const fields = useAtomValue(numberFieldsAtom);
  const conditions = useAtomValue(pluginConditionsAtom);
  const selectedId = useAtomValue(selectedConditionIdAtom);
  const [fieldCode, setFieldCode] = useAtom(fieldCodeAtom);
  const selected = fields.find((field) => field.code === fieldCode);
  const notUnique = selected && !('unique' in selected && selected.unique);
  const duplicated =
    fieldCode !== '' &&
    conditions.some(
      (condition) => condition.id !== selectedId && condition.fieldCode === fieldCode
    );
  return (
    <Stack gap='sm'>
      <FieldCombobox
        fields={fields}
        label={t('config.condition.field.label')}
        value={fieldCode}
        lang={lang}
        width='md'
        onChange={setFieldCode}
      />
      {notUnique && <Alert tone='warning'>{t('config.condition.field.notUnique')}</Alert>}
      {duplicated && <Alert tone='warning'>{t('config.condition.field.duplicate')}</Alert>}
    </Stack>
  );
};

const FieldSection: FC = () => (
  <FormSection
    title={t('config.form.section.field')}
    description={t('config.form.description.field')}
  >
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <FieldContent />
    </Suspense>
  </FormSection>
);

const FormatSection: FC = () => {
  const [template, setTemplate] = useAtom(templateAtom);
  const [digits, setDigits] = useAtom(digitsAtom);
  const reset = useAtomValue(resetAtom);
  const fiscalStartMonth = useAtomValue(fiscalStartMonthAtom);
  const problem = validateTemplate(template);
  const missingPeriod = problem === null && !hasPeriodIdentifier({ template, reset });
  const today = toDateParts(new Date());
  const preview =
    problem === null && today
      ? formatNumber({ template, digits, reset, fiscalStartMonth }, today, 1)
      : null;
  return (
    <FormSection
      title={t('config.form.section.format')}
      description={t('config.form.description.format')}
    >
      <Stack gap='sm'>
        <TextField
          label={t('config.condition.template.label')}
          value={template}
          width='md'
          error={
            problem === 'noSeq'
              ? t('config.condition.template.noSeq')
              : problem === 'multipleSeq'
                ? t('config.condition.template.multipleSeq')
                : undefined
          }
          helperText={preview ? t('config.condition.preview', preview) : undefined}
          onChange={(event) => setTemplate(event.target.value)}
        />
        {missingPeriod && (
          <Alert tone='warning'>{t('config.condition.template.missingPeriod')}</Alert>
        )}
        <NumberField
          label={t('config.condition.digits.label')}
          value={digits}
          min={1}
          max={10}
          step={1}
          allowDecimal={false}
          emptyFallback={4}
          width='sm'
          onValueChange={(value) => setDigits(Math.min(10, Math.max(1, Math.floor(value))))}
        />
      </Stack>
    </FormSection>
  );
};

const BaseDateContent: FC = () => {
  const fields = useAtomValue(dateFieldsAtom);
  const [baseDateFieldCode, setBaseDateFieldCode] = useAtom(baseDateFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      label={t('config.condition.baseDate.label')}
      value={baseDateFieldCode}
      lang={lang}
      width='md'
      onChange={setBaseDateFieldCode}
    />
  );
};

const ResetSection: FC = () => {
  const [reset, setReset] = useAtom(resetAtom);
  const [fiscalStartMonth, setFiscalStartMonth] = useAtom(fiscalStartMonthAtom);
  return (
    <FormSection
      title={t('config.form.section.reset')}
      description={t('config.form.description.reset')}
    >
      <Stack gap='sm'>
        <SelectField
          label={t('config.condition.reset.label')}
          value={reset}
          width='sm'
          options={(['none', 'year', 'fiscalYear', 'month', 'day'] as const).map((unit) => ({
            value: unit,
            label: t(`config.condition.reset.${unit}`),
          }))}
          onChange={(event) => setReset(event.target.value as ResetUnit)}
        />
        <SelectField
          label={t('config.condition.fiscalStartMonth.label')}
          value={String(fiscalStartMonth)}
          width='sm'
          options={Array.from({ length: 12 }, (_, i) => ({
            value: String(i + 1),
            label: t('config.condition.fiscalStartMonth.option', String(i + 1)),
          }))}
          onChange={(event) => setFiscalStartMonth(Number(event.target.value))}
        />
        <Suspense fallback={<Skeleton width='md' height='input' />}>
          <BaseDateContent />
        </Suspense>
      </Stack>
    </FormSection>
  );
};

const BehaviorSection: FC = () => {
  const [lockField, setLockField] = useAtom(lockFieldAtom);
  const [showBulkButton, setShowBulkButton] = useAtom(showBulkButtonAtom);
  return (
    <FormSection
      title={t('config.form.section.behavior')}
      description={t('config.form.description.behavior')}
    >
      <Stack gap='sm'>
        <SwitchRow
          checked={lockField}
          label={t('config.condition.lockField.label')}
          onCheckedChange={setLockField}
        />
        <SwitchRow
          checked={showBulkButton}
          label={t('config.condition.showBulkButton.label')}
          onCheckedChange={setShowBulkButton}
        />
      </Stack>
    </FormSection>
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <MemoSection />
      <FieldSection />
      <FormatSection />
      <ResetSection />
      <BehaviorSection />
      <DeleteButton />
    </Stack>
  );
}
