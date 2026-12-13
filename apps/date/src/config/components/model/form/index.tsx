import { FormSection, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { isBulkUpdateButtonVisibleAtom, isTargetFieldDisabledAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import CalculationsForm from './form-calculations';
import TargetFieldCodeForm from './form-target-field-code';

function TargetFieldDisabledSwitch() {
  const [checked, setChecked] = useAtom(isTargetFieldDisabledAtom);
  return (
    <SwitchRow
      checked={checked}
      onCheckedChange={setChecked}
      label={t('config.condition.isTargetFieldDisabled.label')}
    />
  );
}

function BulkUpdateVisibleSwitch() {
  const [checked, setChecked] = useAtom(isBulkUpdateButtonVisibleAtom);
  return (
    <SwitchRow
      checked={checked}
      onCheckedChange={setChecked}
      label={t('config.condition.isBulkUpdateButtonVisible.label')}
    />
  );
}

export default function ConditionForm() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.condition.targetFieldCode.title')}
        description={t('config.condition.targetFieldCode.description')}
      >
        <TargetFieldCodeForm />
        <TargetFieldDisabledSwitch />
      </FormSection>

      <FormSection
        title={t('config.condition.calculations.title')}
        description={t('config.condition.calculations.description')}
      >
        <CalculationsForm />
      </FormSection>

      <FormSection
        title={t('config.condition.bulkUpdate.title')}
        description={t('config.condition.bulkUpdate.description')}
      >
        <BulkUpdateVisibleSwitch />
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}
