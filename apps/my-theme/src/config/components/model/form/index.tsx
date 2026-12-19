import { FormSection, Stack, SwitchRow, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { getConditionPropertyAtom, isConditionIdUnselectedAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import CommonSettings from './common';
import DeleteButton from './condition-delete-button';
import FieldsForm from './form-fields';

const memoAtom = getConditionPropertyAtom('memo');
const isSampleUIShownAtom = getConditionPropertyAtom('isSampleUIShown');

function MemoSection() {
  const [memo, setMemo] = useAtom(memoAtom);
  return (
    <FormSection
      title={t('config.condition.memo.title')}
      description={t('config.condition.memo.description')}
    >
      <TextField
        label={t('config.condition.memo.label')}
        placeholder={t('config.condition.memo.placeholder')}
        value={memo}
        width='lg'
        onChange={(e) => setMemo(e.target.value)}
      />
    </FormSection>
  );
}

function SampleUISection() {
  const [isSampleUIShown, setIsSampleUIShown] = useAtom(isSampleUIShownAtom);
  return (
    <FormSection
      title={t('config.condition.sampleUI.title')}
      description={t('config.condition.sampleUI.description')}
    >
      <SwitchRow
        label={t('config.condition.sampleUI.label')}
        checked={isSampleUIShown}
        onCheckedChange={setIsSampleUIShown}
      />
    </FormSection>
  );
}

function FormContent() {
  return (
    <Stack gap='lg'>
      <MemoSection />
      <FormSection
        title={t('config.condition.fields.title')}
        description={t('config.condition.fields.description')}
      >
        <FieldsForm />
      </FormSection>
      <SampleUISection />
      <DeleteButton />
    </Stack>
  );
}

export default function FormContainer() {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
}
