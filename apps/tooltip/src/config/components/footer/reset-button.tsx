import { PluginConfigResetButton } from '@konomi-app/kintone-utilities-react';
import { RESET, useAtomCallback } from '@repo/jotai/utils';
import { useSnackbar } from 'notistack';
import { useCallback } from 'react';
import { createConfig } from '@/lib/plugin';
import { pluginConfigAtom, selectedConditionIdAtom } from '../../states/plugin';

export default function ResetButton() {
  const { enqueueSnackbar } = useSnackbar();

  const reset = useAtomCallback(
    useCallback(
      (_, set) => {
        set(pluginConfigAtom, createConfig());
        set(selectedConditionIdAtom, RESET);
        enqueueSnackbar('設定をリセットしました', { variant: 'success' });
      },
      [enqueueSnackbar]
    )
  );

  return <PluginConfigResetButton reset={reset} />;
}
