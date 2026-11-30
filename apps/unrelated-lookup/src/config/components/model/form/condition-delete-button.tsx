import { PluginConditionDeleteButton } from '@repo/kintone-react';
import { toast } from '@repo/ui/web-components';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { RESET } from 'jotai/utils';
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
