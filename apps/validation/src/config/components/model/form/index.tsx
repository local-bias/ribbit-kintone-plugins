import { FormSection, Stack, SwitchRow } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom, isConditionIdUnselectedAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import CommonSettings from './common';
import DeleteButton from './condition-delete-button';
import FormApplyConditions from './form-apply-conditions';
import FieldCodeForm from './form-fieldcode';
import ValidationRulesForm from './form-rules';
import TargetEventsForm from './form-target-events';

const showErrorOnChangeAtom = getConditionPropertyAtom('showErrorOnChange');

const FormContent: FC = () => {
  const [showErrorOnChange, setShowErrorOnChange] = useAtom(showErrorOnChangeAtom);

  return (
    <div className='p-4 sm:p-6'>
      <Stack gap='none'>
        <FormSection
          title={t('config.condition.fieldCode.title')}
          description={t('config.condition.fieldCode.description')}
        >
          <FieldCodeForm />
        </FormSection>
        <FormSection
          title={t('config.condition.targetEvents.title')}
          description={t('config.condition.targetEvents.description')}
        >
          <TargetEventsForm />
        </FormSection>
        <FormSection
          title={t('config.condition.applyConditions.title')}
          description={t('config.condition.applyConditions.description')}
        >
          <FormApplyConditions />
        </FormSection>
        <FormSection
          title={t('config.condition.showErrorOnChange.title')}
          description={t('config.condition.showErrorOnChange.description')}
        >
          <SwitchRow
            label={t('config.condition.showErrorOnChange.label')}
            checked={showErrorOnChange}
            onCheckedChange={setShowErrorOnChange}
          />
        </FormSection>
        <FormSection
          title={t('config.condition.rules.title')}
          description={t('config.condition.rules.description')}
        >
          <ValidationRulesForm />
        </FormSection>
      </Stack>
      <div className='mt-6'>
        <DeleteButton />
      </div>
    </div>
  );
};

const FormContainer: FC = () => {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
};

export default FormContainer;
