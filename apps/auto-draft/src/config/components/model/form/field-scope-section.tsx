import {
  FormSection,
  MultiFieldCombobox,
  Radio,
  RadioGroup,
  Skeleton,
  SwitchRow,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { restorableAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { FieldScopeMode } from '@/schema/plugin-config';

const fieldScopeModeAtom = getConditionPropertyAtom('fieldScopeMode');
const targetFieldCodesAtom = getConditionPropertyAtom('targetFieldCodes');
const enableLookupRefreshAtom = getConditionPropertyAtom('enableLookupRefresh');

function TargetFieldsPickerContent() {
  const fields = useAtomValue(restorableAppFieldsAtom);
  const scopeMode = useAtomValue(fieldScopeModeAtom);
  const [fieldCodes, setFieldCodes] = useAtom(targetFieldCodesAtom);

  const label =
    scopeMode === 'include'
      ? t('config.field.targetFieldCodes.includeLabel')
      : t('config.field.targetFieldCodes.excludeLabel');

  return (
    <MultiFieldCombobox
      fields={fields}
      values={fieldCodes}
      onChange={setFieldCodes}
      label={label}
      placeholder={t('config.field.targetFieldCodes.placeholder')}
      width='lg'
    />
  );
}

export default function FieldScopeSection() {
  const [scopeMode, setScopeMode] = useAtom(fieldScopeModeAtom);
  const [enableLookupRefresh, setEnableLookupRefresh] = useAtom(enableLookupRefreshAtom);

  return (
    <FormSection
      title={t('config.section.fields.title')}
      description={t('config.section.fields.description')}
    >
      <div className='flex flex-col gap-2'>
        <span className='text-sm font-medium text-fg'>
          {t('config.field.fieldScopeMode.label')}
        </span>
        <RadioGroup
          value={scopeMode}
          onValueChange={(value) => setScopeMode(value as FieldScopeMode)}
          aria-label={t('config.field.fieldScopeMode.label')}
        >
          <Radio value='exclude' label={t('config.field.fieldScopeMode.exclude')} />
          <Radio value='include' label={t('config.field.fieldScopeMode.include')} />
        </RadioGroup>
      </div>
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <TargetFieldsPickerContent />
      </Suspense>
      <SwitchRow
        checked={enableLookupRefresh}
        onCheckedChange={setEnableLookupRefresh}
        label={t('config.field.enableLookupRefresh.label')}
      />
    </FormSection>
  );
}
