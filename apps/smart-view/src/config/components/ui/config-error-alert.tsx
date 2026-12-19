import { Alert, Button, rbToast, Stack } from '@repo/design-system';
import { useAtom, useSetAtom } from 'jotai';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { createConfig } from '@/lib/plugin';
import { configErrorAtom, pluginConfigAtom } from '../../states/plugin';

/**
 * プラグイン設定の読み込み時に発生したエラーを表示するコンポーネント
 * リセットボタンで設定をデフォルトに戻すことができる
 */
export const ConfigErrorAlert: FC = () => {
  const [configError, setConfigError] = useAtom(configErrorAtom);
  const setPluginConfig = useSetAtom(pluginConfigAtom);

  if (!configError) {
    return null;
  }

  const handleReset = () => {
    try {
      setPluginConfig(createConfig());
      setConfigError(null);
      rbToast.success(t('config.error.migration.resetSuccess'));
    } catch {
      rbToast.error(t('config.error.migration.resetFailed'));
    }
  };

  return (
    <Alert
      tone='warning'
      title={t('config.error.migration.title')}
      action={
        <Button variant='outline' size='sm' onClick={handleReset}>
          {t('config.error.migration.resetButton')}
        </Button>
      }
    >
      <Stack gap='xs'>
        <p className='m-0'>{t('config.error.migration.description')}</p>
        {configError.message && (
          <p className='m-0 text-xs text-fg-muted'>
            {t('config.error.migration.errorDetails')}: {configError.message}
          </p>
        )}
        <div className='text-xs'>
          <p className='m-0 mb-1 font-semibold'>{t('config.error.migration.recoverySteps')}</p>
          <ol className='m-0 list-decimal pl-5 space-y-0.5'>
            <li>{t('config.error.migration.step1')}</li>
            <li>{t('config.error.migration.step2')}</li>
            <li>{t('config.error.migration.step3')}</li>
          </ol>
        </div>
      </Stack>
    </Alert>
  );
};
