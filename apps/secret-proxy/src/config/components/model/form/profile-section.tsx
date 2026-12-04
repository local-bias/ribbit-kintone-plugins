import { FormControlLabel, FormHelperText, Switch, TextField } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtom } from 'jotai';
import type { ChangeEventHandler } from 'react';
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

  const onEnabledChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setEnabled(event.target.checked);
  };

  const onProfileKeyChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setProfileKey(event.target.value);
  };

  const onMemoChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setMemo(event.target.value);
  };

  const hasProfileKeyError = profileKey.trim().length > 0 && !isValidProfileKey(profileKey);

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.form.section.profile')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.form.description.profile')}</PluginFormDescription>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <FormControlLabel
            control={<Switch checked={enabled} onChange={onEnabledChange} color='primary' />}
            label={t('config.condition.enabled.label')}
          />
          <FormHelperText sx={{ mt: 0 }}>{t('config.condition.enabled.helper')}</FormHelperText>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <TextField
            label={t('config.condition.profileKey.label')}
            placeholder={t('config.condition.profileKey.placeholder')}
            value={profileKey}
            onChange={onProfileKeyChange}
            error={hasProfileKeyError}
            helperText={t('config.condition.profileKey.helper')}
            sx={{ width: 320 }}
            slotProps={{
              htmlInput: {
                autoComplete: 'off',
                spellCheck: false,
              },
            }}
          />

          <TextField
            label={t('config.condition.memo.label')}
            placeholder={t('config.condition.memo.placeholder')}
            value={memo}
            onChange={onMemoChange}
            sx={{ width: 320 }}
          />
        </div>
      </div>
    </PluginFormSection>
  );
}
