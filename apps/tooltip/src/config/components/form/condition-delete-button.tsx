import { DesignSystemConditionDeleteButton } from '@repo/plugin/design-system';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

export default function ConditionDeleteButton() {
  return (
    <DesignSystemConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
      labels={{
        dialogMessage:
          '選択中のツールチップ設定を削除します。この操作は「設定を保存」を押すまで確定されません。',
      }}
    />
  );
}
