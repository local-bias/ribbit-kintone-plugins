import { DesignSystemConditionDeleteButton } from '@repo/plugin/design-system';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';

export default function DeleteButton() {
  return (
    <DesignSystemConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
      labels={{
        button: 'この帳票設定を削除',
        dialogTitle: '帳票設定を削除しますか？',
        dialogMessage:
          '選択中の帳票設定を削除します。テンプレート管理アプリ側のレコード本体は削除されません。',
        confirm: '削除する',
        cancel: 'キャンセル',
        close: '閉じる',
      }}
    />
  );
}
