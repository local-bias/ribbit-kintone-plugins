import { Alert, Stack } from '@repo/design-system';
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
    <Stack gap='lg'>
      {configError && <Alert tone='warning'>{t('config.restoreError.banner')}</Alert>}
      {saveError && <Alert tone='destructive'>{saveError}</Alert>}
      <Alert tone='info'>{t('config.security.banner')}</Alert>

      <ProfileSection />
      <EndpointSection />
      <SecretEntriesSection kind='headers' />
      <SecretEntriesSection kind='data' />
      <UsageSnippetSection />
      <DeleteButton />
    </Stack>
  );
}
