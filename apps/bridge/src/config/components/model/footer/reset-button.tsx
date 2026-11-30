import { PluginConfigResetButton } from '@repo/kintone-react';
import { toast } from '@repo/ui/web-components';
import { useSetAtom } from 'jotai';
import { type FC, memo } from 'react';
import { t } from '@/lib/i18n';
import { createConfig } from '@/lib/plugin';
import { pluginConfigAtom } from '../../../states/plugin';

const Component: FC = () => {
  const setStorage = useSetAtom(pluginConfigAtom);

  const reset = () => {
    setStorage(createConfig());
    toast.success(t('config.toast.reset'));
  };

  return <PluginConfigResetButton reset={reset} />;
};

export default memo(Component);
