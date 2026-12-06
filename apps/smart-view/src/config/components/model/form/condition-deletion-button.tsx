import { ConfigConditionDeleteButton } from '@repo/plugin/react/toast';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

export default function ConditionDeletionButton() {
  return (
    <ConfigConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
    />
  );
}
