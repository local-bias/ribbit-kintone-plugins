import { Button, FormSection, rbToast, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { Copy } from 'lucide-react';
import { selectedConditionAtom, selectedSecretDataAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { buildUsageSnippet } from '@/lib/snippet';

export default function UsageSnippetSection() {
  const condition = useAtomValue(selectedConditionAtom);
  const secretDataDrafts = useAtomValue(selectedSecretDataAtom);
  const hasSecretData = secretDataDrafts.some((entry) => entry.key.trim().length > 0);
  const snippet = buildUsageSnippet(condition, { hasSecretData });

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      rbToast.success(t('config.form.snippet.copied'));
    } catch {
      rbToast.error(t('config.form.snippet.copyFailed'));
    }
  };

  return (
    <FormSection
      title={t('config.form.section.snippet')}
      description={t('config.form.description.snippet')}
    >
      <Stack gap='sm'>
        <pre className='m-0 overflow-x-auto rounded-surface border border-hairline bg-fg p-5 font-mono text-xs leading-[1.65] text-bg'>
          <code>{snippet}</code>
        </pre>

        <div>
          <Button
            variant='primary-outline'
            size='sm'
            startIcon={<Copy className='h-3.5 w-3.5' strokeWidth={1.75} />}
            onClick={() => void onCopy()}
          >
            {t('config.form.snippet.copy')}
          </Button>
        </div>
      </Stack>
    </FormSection>
  );
}
