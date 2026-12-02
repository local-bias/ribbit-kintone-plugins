import { JotaiFieldMultiSelect, JotaiRadio, JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtom, useAtomValue } from 'jotai';
import { restorableAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { FieldScopeMode } from '@/schema/plugin-config';

const fieldScopeModeAtom = getConditionPropertyAtom('fieldScopeMode');
const targetFieldCodesAtom = getConditionPropertyAtom('targetFieldCodes');
const enableLookupRefreshAtom = getConditionPropertyAtom('enableLookupRefresh');

const scopeOptions: { label: string; value: FieldScopeMode }[] = [
  { value: 'exclude', label: t('config.field.fieldScopeMode.exclude') },
  { value: 'include', label: t('config.field.fieldScopeMode.include') },
];

function TargetFieldsPicker() {
  const scopeMode = useAtomValue(fieldScopeModeAtom);
  const [fieldCodes, setFieldCodes] = useAtom(targetFieldCodesAtom);

  const label =
    scopeMode === 'include'
      ? t('config.field.targetFieldCodes.includeLabel')
      : t('config.field.targetFieldCodes.excludeLabel');

  return (
    <JotaiFieldMultiSelect
      fieldPropertiesAtom={restorableAppFieldsAtom}
      fieldCodes={fieldCodes}
      onChange={setFieldCodes}
      label={label}
      placeholder={t('config.field.targetFieldCodes.placeholder')}
      sx={{ width: 520, maxWidth: '100%' }}
    />
  );
}

export default function FieldScopeSection() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.fields.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.fields.description')}</PluginFormDescription>
      <div className='flex flex-col gap-4'>
        <JotaiRadio<FieldScopeMode>
          atom={fieldScopeModeAtom}
          label={t('config.field.fieldScopeMode.label')}
          options={scopeOptions}
          width={560}
        />
        <TargetFieldsPicker />
        <JotaiSwitch
          atom={enableLookupRefreshAtom}
          label={t('config.field.enableLookupRefresh.label')}
        />
      </div>
    </PluginFormSection>
  );
}
