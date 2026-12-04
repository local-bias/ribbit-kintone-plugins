import { PluginConditionDeleteButton } from '@repo/kintone-react';
import { useAtomValue, useSetAtom } from 'jotai';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

function ConditionDeleteButtonContent() {
  const onClick = useSetAtom(handlePluginConditionDeleteAtom);
  return <PluginConditionDeleteButton onClick={onClick} />;
}

export default function ConditionDeleteButton() {
  const isShown = useAtomValue(hasMultipleConditionsAtom);
  return isShown ? <ConditionDeleteButtonContent /> : null;
}
