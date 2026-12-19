import { DesignSystemConditionDeleteButton } from '@repo/plugin/design-system';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

export default function ConditionDeletionButton() {
  return (
    <DesignSystemConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
    />
  );
}
