import { Alert } from '@mui/material';
import { useAtomValue } from 'jotai';
import { configErrorAtom, saveErrorAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import EndpointSection from './endpoint-section';
import ProfileSection from './profile-section';
import SecretEntriesSection from './secret-entries-section';
import UsageSnippetSection from './usage-snippet-section';

export default function Form() {
  const configError = useAtomValue(configErrorAtom);
  const saveError = useAtomValue(saveErrorAtom);

  return (
    <div className='p-4' style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {configError && (
        <Alert severity='warning' sx={{ maxWidth: 760 }}>
          {t('config.restoreError.banner')}
        </Alert>
      )}
      {saveError && (
        <Alert severity='error' sx={{ maxWidth: 760 }}>
          {saveError}
        </Alert>
      )}
      <Alert severity='info' sx={{ maxWidth: 760 }}>
        {t('config.security.banner')}
      </Alert>

      <ProfileSection />
      <EndpointSection />
      <SecretEntriesSection kind='headers' />
      <SecretEntriesSection kind='data' />
      <UsageSnippetSection />
      <DeleteButton />
    </div>
  );
}
