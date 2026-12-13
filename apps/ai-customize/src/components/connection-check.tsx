import { Alert, Button, ConfirmDialog, Stack } from '@repo/design-system';
import { PlugZap } from 'lucide-react';
import { useState } from 'react';
import type { ConnectionAuth } from '@/lib/ai/connection';
import { modelName } from '@/lib/ai/conversation';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import type { AiErrorKind } from '@/lib/ai/errors';
import { t } from '@/lib/i18n';
import type { PluginCommonConfig } from '@/schema/plugin-config';

export function ConnectionCheck({
  common,
  auth,
  version,
}: {
  common: PluginCommonConfig;
  auth: ConnectionAuth;
  version: object;
}) {
  const [check, setCheck] = useState<{ version: object; result?: AiErrorKind | 'success' } | null>(
    null
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const current = check?.version === version ? check : null;
  const endpoint = common.providerType === 'kintone' ? null : buildProxyEndpoint(common);
  if (endpoint && !endpoint.ok) return null;
  if (!endpoint && 'apiKey' in auth) return null;
  const missingKey = 'apiKey' in auth && !auth.apiKey.trim();
  const busy = check !== null && !check.result;

  const run = async () => {
    setConfirmOpen(false);
    setCheck({ version });
    try {
      const { checkAiConnection } = await import(/* webpackMode: "eager" */ '../lib/ai/connection');
      const result = await checkAiConnection(common, auth);
      setCheck({ version, result });
    } catch {
      setCheck({ version, result: 'unknown' });
    }
  };

  const confirmMessage = endpoint
    ? t('config.check.confirm', endpoint.endpoint.url, modelName(common))
    : t('config.check.kintoneConfirm', modelName(common));

  return (
    <Stack gap='xs'>
      <div>
        <Button
          variant='outline'
          size='sm'
          loading={busy}
          disabled={missingKey}
          startIcon={<PlugZap className='size-3.5' strokeWidth={1.75} />}
          onClick={(event) => {
            if (event.nativeEvent.isTrusted) {
              setConfirmOpen(true);
            }
          }}
        >
          {t(current && !current.result ? 'config.check.busy' : 'config.check.ai')}
        </Button>
      </div>
      {missingKey && <p className='m-0 text-xs text-fg-muted'>{t('config.check.enterKey')}</p>}
      {current?.result &&
        (current.result === 'success' ? (
          <Alert tone='success' compact>
            {t('config.check.aiSuccess')}
          </Alert>
        ) : (
          <Alert tone='destructive' compact>
            {t(`desktop.chat.error.${current.result}`)}
          </Alert>
        ))}
      <ConfirmDialog
        open={confirmOpen}
        title={t('config.check.ai')}
        description={confirmMessage}
        confirmLabel={t('config.check.ai')}
        cancelLabel={t('desktop.common.cancel')}
        closeLabel={t('desktop.panel.close')}
        tone='primary'
        onClose={() => setConfirmOpen(false)}
        onConfirm={(event) => {
          if (event.nativeEvent.isTrusted) {
            void run();
          }
        }}
      />
    </Stack>
  );
}
