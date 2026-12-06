import { Alert, AlertTitle, Button, Stack } from '@mui/material';
import { type PrimitiveAtom, useAtom, useSetAtom } from 'jotai';
import type { PluginConfigNotifier } from './notifier';

export type ConfigErrorAlertTranslationKey =
  | 'config.error.migration.title'
  | 'config.error.migration.description'
  | 'config.error.migration.errorDetails'
  | 'config.error.migration.recoverySteps'
  | 'config.error.migration.step1'
  | 'config.error.migration.step2'
  | 'config.error.migration.step3'
  | 'config.error.migration.resetButton'
  | 'config.error.migration.resetSuccess'
  | 'config.error.migration.resetFailed';

export type ConfigErrorAlertProps<Config> = {
  configErrorAtom: PrimitiveAtom<Error | null>;
  pluginConfigAtom: PrimitiveAtom<Config>;
  createConfig: () => Config;
  t: (key: ConfigErrorAlertTranslationKey) => string;
  notifier: PluginConfigNotifier;
};

/**
 * プラグイン設定の読み込み・マイグレーション時に発生したエラーを表示し、
 * デフォルト設定へリセットするためのアラートコンポーネントです。
 */
export function ConfigErrorAlertBase<Config>({
  configErrorAtom,
  pluginConfigAtom,
  createConfig,
  t,
  notifier,
}: ConfigErrorAlertProps<Config>) {
  const [error, setError] = useAtom(configErrorAtom);
  const setPluginConfig = useSetAtom(pluginConfigAtom);

  if (!error) {
    return null;
  }

  const handleReset = () => {
    try {
      const defaultConfig = createConfig();
      setPluginConfig(defaultConfig);
      setError(null);
      notifier.success(t('config.error.migration.resetSuccess'));
    } catch (resetError) {
      console.error('設定のリセットに失敗しました', resetError);
      notifier.error(t('config.error.migration.resetFailed'));
    }
  };

  return (
    <Alert severity='error' sx={{ mb: 2 }}>
      <AlertTitle>{t('config.error.migration.title')}</AlertTitle>
      <Stack spacing={2}>
        <div>
          <p>{t('config.error.migration.description')}</p>
          <details style={{ marginTop: '8px' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>
              {t('config.error.migration.errorDetails')}
            </summary>
            <pre
              style={{
                marginTop: '8px',
                padding: '8px',
                backgroundColor: '#f5f5f5',
                borderRadius: '4px',
                overflow: 'auto',
                maxHeight: '200px',
                fontSize: '12px',
              }}
            >
              {error.message}
              {error.stack && `\n\n${error.stack}`}
            </pre>
          </details>
        </div>
        <div>
          <p style={{ marginBottom: '8px' }}>{t('config.error.migration.recoverySteps')}</p>
          <ol style={{ marginLeft: '20px', marginBottom: '16px' }}>
            <li>{t('config.error.migration.step1')}</li>
            <li>{t('config.error.migration.step2')}</li>
            <li>{t('config.error.migration.step3')}</li>
          </ol>
          <Button variant='contained' color='error' onClick={handleReset}>
            {t('config.error.migration.resetButton')}
          </Button>
        </div>
      </Stack>
    </Alert>
  );
}
