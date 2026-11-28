import { useAtomValue, useSetAtom } from '@repo/jotai';
import { PluginConditionDeleteButton } from '@repo/kintone-react';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '../../../states/plugin';

function ConditionDeleteButtonContent() {
  const onClick = useSetAtom(handlePluginConditionDeleteAtom);
  return <PluginConditionDeleteButton {...{ onClick }} />;
}

export default function ConditionDeleteButton() {
  const isShown = useAtomValue(hasMultipleConditionsAtom);
  return isShown ? <ConditionDeleteButtonContent /> : null;
}
