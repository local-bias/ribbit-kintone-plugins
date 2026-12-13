import { Alert, Button } from '@mui/material';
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
  const current = check?.version === version ? check : null;
  const endpoint = common.providerType === 'kintone' ? null : buildProxyEndpoint(common);
  if (endpoint && !endpoint.ok) return null;
  if (!endpoint && 'apiKey' in auth) return null;
  const missingKey = 'apiKey' in auth && !auth.apiKey.trim();
  const run = async () => {
    if (
      !window.confirm(
        endpoint
          ? t('config.check.confirm', endpoint.endpoint.url, modelName(common))
          : t('config.check.kintoneConfirm', modelName(common))
      )
    )
      return;
    setCheck({ version });
    try {
      const { checkAiConnection } = await import(/* webpackMode: "eager" */ '../lib/ai/connection');
      const result = await checkAiConnection(common, auth);
      setCheck({ version, result });
    } catch {
      setCheck({ version, result: 'unknown' });
    }
  };
  return (
    <div>
      <Button
        variant='outlined'
        size='small'
        disabled={missingKey || (check !== null && !check.result)}
        onClick={(event) => {
          if (event.nativeEvent.isTrusted) void run();
        }}
      >
        {t(current && !current.result ? 'config.check.busy' : 'config.check.ai')}
      </Button>
      {missingKey && (
        <div>
          <small>{t('config.check.enterKey')}</small>
        </div>
      )}
      {current?.result &&
        (current.result === 'success' ? (
          <Alert severity='success'>{t('config.check.aiSuccess')}</Alert>
        ) : (
          <Alert severity='error'>{t(`desktop.chat.error.${current.result}`)}</Alert>
        ))}
    </div>
  );
}
