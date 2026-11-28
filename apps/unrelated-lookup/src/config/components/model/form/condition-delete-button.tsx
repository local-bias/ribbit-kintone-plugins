import { toast } from '@konomi-app/ui';
import { atom, useAtomValue, useSetAtom } from '@repo/jotai';
import { RESET } from '@repo/jotai/utils';
import { PluginConditionDeleteButton } from '@repo/kintone-react';
import { type FC, memo } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '../../../states/plugin';

const handleConditionDeleteAtom = atom(null, (get, set) => {
  const selectedConditionId = get(selectedConditionIdAtom);
  set(pluginConditionsAtom, (prev) =>
    prev.filter((condition) => condition.id !== selectedConditionId)
  );
  set(selectedConditionIdAtom, RESET);
  toast.success('設定を削除しました');
});

const Container: FC = () => {
  const conditions = useAtomValue(pluginConditionsAtom);
  const onClick = useSetAtom(handleConditionDeleteAtom);
  if (conditions.length < 2) {
    return null;
  }
  return <PluginConditionDeleteButton {...{ onClick }} />;
};

export default memo(Container);
