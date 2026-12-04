import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Button } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { toast } from '@repo/ui/web-components';
import { useAtomValue } from 'jotai';
import { selectedConditionAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { buildUsageSnippet } from '@/lib/snippet';

export default function UsageSnippetSection() {
  const condition = useAtomValue(selectedConditionAtom);
  const snippet = buildUsageSnippet(condition);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      toast.success(t('config.form.snippet.copied'));
    } catch {
      toast.error(t('config.form.snippet.copyFailed'));
    }
  };

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.form.section.snippet')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.form.description.snippet')}</PluginFormDescription>

      <div style={{ maxWidth: 760 }}>
        <pre
          style={{
            margin: 0,
            padding: 16,
            borderRadius: 8,
            backgroundColor: '#111827',
            color: '#f9fafb',
            fontSize: 12.5,
            lineHeight: 1.6,
            overflowX: 'auto',
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
          }}
        >
          <code>{snippet}</code>
        </pre>

        <div style={{ marginTop: 10 }}>
          <Button variant='outlined' size='small' startIcon={<ContentCopyIcon />} onClick={onCopy}>
            {t('config.form.snippet.copy')}
          </Button>
        </div>
      </div>
    </PluginFormSection>
  );
}
