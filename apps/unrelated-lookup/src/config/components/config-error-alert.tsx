import { Alert, Button, rbToast, Stack } from '@repo/design-system';
import { useAtom, useSetAtom } from 'jotai';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { createConfig } from '@/lib/plugin';
import { configErrorAtom, pluginConfigAtom } from '../states/plugin';

/**
 * プラグイン設定の読み込み時に発生したエラーを表示するコンポーネント
 * リセットボタンで設定をデフォルトに戻すことができる
 */
export const ConfigErrorAlert: FC = () => {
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
      rbToast.success(t('config.error.migration.resetSuccess'));
    } catch (resetError) {
      console.error('設定のリセットに失敗しました', resetError);
      rbToast.error(t('config.error.migration.resetFailed'));
    }
  };

  return (
    <div className='mb-4'>
      <Alert tone='destructive' title={t('config.error.migration.title')}>
        <Stack gap='sm'>
          <div>
            <p className='m-0'>{t('config.error.migration.description')}</p>
            <details className='mt-2'>
              <summary className='cursor-pointer font-semibold'>
                {t('config.error.migration.errorDetails')}
              </summary>
              <pre className='mt-2 max-h-50 overflow-auto rounded-control border border-hairline bg-surface-subtle p-2 text-xs text-fg'>
                {error.message}
                {error.stack && `\n\n${error.stack}`}
              </pre>
            </details>
          </div>
          <Stack gap='xs'>
            <p className='m-0'>{t('config.error.migration.recoverySteps')}</p>
            <ol className='m-0 list-decimal pl-5'>
              <li>{t('config.error.migration.step1')}</li>
              <li>{t('config.error.migration.step2')}</li>
              <li>{t('config.error.migration.step3')}</li>
            </ol>
            <div className='pt-2'>
              <Button variant='destructive' size='sm' onClick={handleReset}>
                {t('config.error.migration.resetButton')}
              </Button>
            </div>
          </Stack>
        </Stack>
      </Alert>
    </div>
  );
};
