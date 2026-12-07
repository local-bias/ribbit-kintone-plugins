import { FormSection, Inline, SwitchRow, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { isValidProfileKey } from '@/lib/url-matcher';

const enabledAtom = getConditionPropertyAtom('enabled');
const profileKeyAtom = getConditionPropertyAtom('profileKey');
const memoAtom = getConditionPropertyAtom('memo');

export default function ProfileSection() {
  const [enabled, setEnabled] = useAtom(enabledAtom);
  const [profileKey, setProfileKey] = useAtom(profileKeyAtom);
  const [memo, setMemo] = useAtom(memoAtom);

  const hasProfileKeyError = profileKey.trim().length > 0 && !isValidProfileKey(profileKey);

  return (
    <FormSection
      title={t('config.form.section.profile')}
      description={t('config.form.description.profile')}
    >
      <SwitchRow
        checked={enabled}
        onCheckedChange={setEnabled}
        label={t('config.condition.enabled.label')}
        description={t('config.condition.enabled.helper')}
      />

      <Inline gap='md' align='start'>
        <TextField
          label={t('config.condition.profileKey.label')}
          placeholder={t('config.condition.profileKey.placeholder')}
          value={profileKey}
          onChange={(event) => setProfileKey(event.target.value)}
          error={hasProfileKeyError ? t('config.condition.profileKey.helper') : undefined}
          helperText={!hasProfileKeyError ? t('config.condition.profileKey.helper') : undefined}
          width='lg'
          autoComplete='off'
          spellCheck={false}
        />

        <TextField
          label={t('config.condition.memo.label')}
          placeholder={t('config.condition.memo.placeholder')}
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
          width='lg'
        />
      </Inline>
    </FormSection>
  );
}
