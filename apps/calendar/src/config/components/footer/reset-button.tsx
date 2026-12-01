import { PluginConfigResetButton } from '@repo/kintone-react';
import { atom, useSetAtom } from 'jotai';
import { enqueueSnackbar } from 'notistack';
import { type FC, memo } from 'react';
import { t } from '@/lib/i18n-plugin';
import { createConfig } from '@/lib/plugin';
import { pluginConfigAtom } from '../../states/plugin';

const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(pluginConfigAtom, createConfig());
  enqueueSnackbar(t('config.toast.settingReset'), { variant: 'success' });
});

const Component: FC = () => {
  const reset = useSetAtom(handlePluginConfigResetAtom);
  return <PluginConfigResetButton reset={reset} />;
};

export default memo(Component);
