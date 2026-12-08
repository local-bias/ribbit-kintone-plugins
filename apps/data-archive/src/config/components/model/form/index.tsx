import { Alert, Stack } from '@repo/design-system';
import { ExternalLink } from 'lucide-react';
import { t } from '@/lib/i18n';
import { HERITA_VIEWER_NAME, HERITA_VIEWER_URL } from '@/lib/viewer';
import AccessSection from './access-section';
import ButtonSection from './button-section';
import ExportDefaultsSection from './export-defaults-section';

export default function Form() {
  return (
    <Stack gap='lg'>
      <Alert tone='info' title={t('config.notice.title')}>
        <p className='m-0'>{t('config.notice.body')}</p>
        <p className='mt-2 mb-0 flex flex-wrap items-center gap-x-2 gap-y-1'>
          <span>{t('config.notice.viewerDescription', HERITA_VIEWER_NAME)}</span>
          <a
            href={HERITA_VIEWER_URL}
            target='_blank'
            rel='noopener noreferrer'
            className='inline-flex items-center gap-1 font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-none focus-visible:shadow-focus'
          >
            <span>{t('config.notice.viewerLink', HERITA_VIEWER_NAME)}</span>
            <span className='sr-only'>{t('config.notice.opensInNewTab')}</span>
            <ExternalLink className='h-3.5 w-3.5 shrink-0' strokeWidth={1.75} aria-hidden='true' />
          </a>
        </p>
      </Alert>
      <ButtonSection />
      <AccessSection />
      <ExportDefaultsSection />
    </Stack>
  );
}
