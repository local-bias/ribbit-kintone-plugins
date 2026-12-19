import { FormSection, SelectField, Stack, SwitchRow, TextareaField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { OverwritePolicy, SubtablePolicy } from '@/schema/plugin-config';

const requireConfirmationAtom = getConditionPropertyAtom('requireConfirmation');
const overwritePolicyAtom = getConditionPropertyAtom('overwritePolicy');
const subtablePolicyAtom = getConditionPropertyAtom('subtablePolicy');
const customPromptAtom = getConditionPropertyAtom('customPrompt');

export default function BehaviorSection() {
  const [requireConfirmation, setRequireConfirmation] = useAtom(requireConfirmationAtom);
  const [overwritePolicy, setOverwritePolicy] = useAtom(overwritePolicyAtom);
  const [subtablePolicy, setSubtablePolicy] = useAtom(subtablePolicyAtom);
  const [customPrompt, setCustomPrompt] = useAtom(customPromptAtom);

  return (
    <FormSection
      title={t('config.form.section.behavior')}
      description={t('config.form.description.behavior')}
    >
      <Stack gap='md'>
        <SwitchRow
          checked={requireConfirmation}
          onCheckedChange={setRequireConfirmation}
          label={t('config.condition.requireConfirmation')}
        />
        <SelectField
          label={t('config.condition.overwritePolicy')}
          value={overwritePolicy}
          onChange={(event) => setOverwritePolicy(event.target.value as OverwritePolicy)}
          options={[
            { value: 'empty-only', label: t('config.condition.overwritePolicy.empty-only') },
            { value: 'overwrite', label: t('config.condition.overwritePolicy.overwrite') },
          ]}
          width='lg'
        />
        <SelectField
          label={t('config.condition.subtablePolicy')}
          value={subtablePolicy}
          onChange={(event) => setSubtablePolicy(event.target.value as SubtablePolicy)}
          options={[
            { value: 'replace', label: t('config.condition.subtablePolicy.replace') },
            { value: 'append', label: t('config.condition.subtablePolicy.append') },
          ]}
          width='lg'
        />
        <TextareaField
          rows={3}
          label={t('config.condition.customPrompt')}
          placeholder={t('config.condition.customPrompt.placeholder')}
          value={customPrompt}
          onChange={(event) => setCustomPrompt(event.target.value)}
          width='full'
        />
      </Stack>
    </FormSection>
  );
}
