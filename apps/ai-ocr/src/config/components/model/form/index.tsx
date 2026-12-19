import { FormSection, Stack, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import {
  commonPropertyAtoms,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import AiSection from './ai-section';
import BehaviorSection from './behavior-section';
import DeleteButton from './condition-delete-button';
import ExtractionModeSection from './extraction-mode-section';
import TriggerSection from './trigger-section';

const conditionMemoAtom = getConditionPropertyAtom('memo');
const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');

const CommonForm: FC = () => {
  const [memo, setMemo] = useAtom(commonPropertyAtoms.memo);

  return (
    <Stack gap='lg'>
      <AiSection />
      <FormSection
        title={t('config.common.section.basic')}
        description={t('config.common.description.memo')}
      >
        <TextField
          label={t('config.common.memo.label')}
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
          width='md'
        />
      </FormSection>
    </Stack>
  );
};

const ConditionForm: FC = () => {
  const [memo, setMemo] = useAtom(conditionMemoAtom);
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.section.basic')}
        description={t('config.form.description.basic')}
      >
        <Stack gap='md'>
          <TextField
            label={t('config.condition.memo.label')}
            placeholder={t('config.condition.memo.placeholder')}
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            width='md'
          />
          <TextField
            label={t('config.condition.buttonLabel.label')}
            helperText={t('config.condition.buttonLabel.help')}
            value={buttonLabel}
            onChange={(event) => setButtonLabel(event.target.value)}
            width='md'
          />
        </Stack>
      </FormSection>

      <ExtractionModeSection />
      <TriggerSection />
      <BehaviorSection />
      <DeleteButton />
    </Stack>
  );
};

export default function Form() {
  const isCommon = useAtomValue(isConditionIdUnselectedAtom);
  return isCommon ? <CommonForm /> : <ConditionForm />;
}
