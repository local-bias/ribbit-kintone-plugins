import { PluginConditionDeleteButton } from '@konomi-app/kintone-utilities-react';
import { useAtomValue } from '@repo/jotai';
import { RESET, useAtomCallback } from '@repo/jotai/utils';
import { produce } from 'immer';
import { useSnackbar } from 'notistack';
import { useCallback } from 'react';
import {
  conditionsLengthAtom,
  pluginConfigAtom,
  selectedConditionIdAtom,
} from '../../states/plugin';

function ConditionDeleteButton() {
  const { enqueueSnackbar } = useSnackbar();
  const conditionsLength = useAtomValue(conditionsLengthAtom);

  const onClick = useAtomCallback(
    useCallback(
      async (get, set) => {
        const id = get(selectedConditionIdAtom);
        set(pluginConfigAtom, (current) =>
          produce(current, (draft) => {
            const index = draft.conditions.findIndex((condition) => condition.id === id);
            if (index !== -1) {
              draft.conditions.splice(index, 1);
            }
          })
        );
        set(selectedConditionIdAtom, RESET);
        enqueueSnackbar('設定を削除しました', { variant: 'success' });
      },
      [enqueueSnackbar]
    )
  );

  if (conditionsLength < 2) {
    return null;
  }

  return <PluginConditionDeleteButton {...{ onClick }} />;
}

export default ConditionDeleteButton;
