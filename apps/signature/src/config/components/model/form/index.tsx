import { CollapsibleCard, FormSection, Stack, Switch, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import FileFieldSelectForm from './form-file-field';
import ImageFormatForm from './form-image-format';
import PadAppearanceForm from './form-pad-appearance';
import SaveModeForm from './form-save-mode';
import TargetSpaceSelectForm from './form-space-select';
import TargetEventsForm from './form-target-events';

const conditionMemoAtom = getConditionPropertyAtom('memo');
const hideVanillaFileFieldAtom = getConditionPropertyAtom('hideVanillaFileField');

function ConditionMemoField() {
  const [memo, setMemo] = useAtom(conditionMemoAtom);
  return (
    <TextField
      label={t('config.condition.memo.label')}
      value={memo}
      onChange={(event) => setMemo(event.target.value)}
      width='lg'
    />
  );
}

function HideVanillaFileFieldSwitch() {
  const [checked, setChecked] = useAtom(hideVanillaFileFieldAtom);
  return (
    <Switch
      checked={Boolean(checked)}
      onCheckedChange={setChecked}
      label={t('config.form.hideVanillaFileField.label')}
    />
  );
}

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.section.basic')}
        description={t('config.form.description.memo')}
      >
        <ConditionMemoField />
      </FormSection>

      <FormSection
        title={t('config.form.section.targetSpace')}
        description={t('config.form.description.targetSpace')}
      >
        <TargetSpaceSelectForm />
      </FormSection>

      <FormSection
        title={t('config.form.section.targetFileField')}
        description={t('config.form.description.targetFileField')}
      >
        <FileFieldSelectForm />
      </FormSection>

      <FormSection
        title={t('config.form.section.imageFormat')}
        description={t('config.form.description.imageFormat')}
      >
        <ImageFormatForm />
      </FormSection>

      <CollapsibleCard title={t('config.form.section.advanced')}>
        <Stack gap='lg'>
          <FormSection
            title={t('config.form.section.targetEvents')}
            description={t('config.form.description.targetEvents')}
          >
            <TargetEventsForm />
          </FormSection>

          <FormSection
            title={t('config.form.section.saveMode')}
            description={t('config.form.description.saveMode')}
          >
            <SaveModeForm />
          </FormSection>

          <FormSection
            title={t('config.form.section.padAppearance')}
            description={t('config.form.description.padAppearance')}
          >
            <PadAppearanceForm />
          </FormSection>

          <FormSection
            title={t('config.form.section.hideVanillaFileField')}
            description={t('config.form.description.hideVanillaFileField')}
          >
            <HideVanillaFileFieldSwitch />
          </FormSection>
        </Stack>
      </CollapsibleCard>

      <DeleteButton />
    </Stack>
  );
}
