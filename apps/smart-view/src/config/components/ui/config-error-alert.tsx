import { ToastConfigErrorAlert } from '@repo/plugin/react/toast';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { createConfig } from '@/lib/plugin';
import { configErrorAtom, pluginConfigAtom } from '../../states/plugin';

/**
 * プラグイン設定の読み込み時に発生したエラーを表示するコンポーネント
 * リセットボタンで設定をデフォルトに戻すことができる
 */
export const ConfigErrorAlert: FC = () => (
  <ToastConfigErrorAlert
    configErrorAtom={configErrorAtom}
    pluginConfigAtom={pluginConfigAtom}
    createConfig={createConfig}
    t={t}
  />
);
