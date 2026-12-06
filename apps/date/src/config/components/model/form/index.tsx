import { JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { isBulkUpdateButtonVisibleAtom, isTargetFieldDisabledAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import CalculationsForm from './form-calculations';
import TargetFieldCodeForm from './form-target-field-code';

export default function ConditionForm() {
  return (
    <div className='p-4'>
      <PluginFormSection>
        <PluginFormTitle>{t('config.condition.targetFieldCode.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.condition.targetFieldCode.description')}
        </PluginFormDescription>
        <div className='flex flex-col gap-4'>
          <TargetFieldCodeForm />
          <JotaiSwitch
            atom={isTargetFieldDisabledAtom}
            label={t('config.condition.isTargetFieldDisabled.label')}
          />
        </div>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.condition.calculations.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.condition.calculations.description')}
        </PluginFormDescription>
        <CalculationsForm />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.condition.bulkUpdate.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.condition.bulkUpdate.description')}
        </PluginFormDescription>
        <div className='flex flex-col gap-4'>
          <JotaiSwitch
            atom={isBulkUpdateButtonVisibleAtom}
            label={t('config.condition.isBulkUpdateButtonVisible.label')}
          />
        </div>
      </PluginFormSection>
      <DeleteButton />
    </div>
  );
}
