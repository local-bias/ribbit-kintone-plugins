import { ConfigConditionDeleteButton } from '@repo/plugin/react';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '../../../states/plugin';

export default function ConditionDeleteButton() {
  return (
    <ConfigConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
    />
  );
}
