import { Alert, Stack } from '@repo/design-system';
import { t } from '@/lib/i18n';
import AccessSection from './access-section';
import ButtonSection from './button-section';
import ExportDefaultsSection from './export-defaults-section';

export default function Form() {
  return (
    <Stack gap='lg'>
      <Alert tone='info' title={t('config.notice.title')}>
        {t('config.notice.body')}
      </Alert>
      <ButtonSection />
      <AccessSection />
      <ExportDefaultsSection />
    </Stack>
  );
}
