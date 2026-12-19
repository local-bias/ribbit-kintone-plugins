import { DesignSystemConfigFooter } from '@repo/plugin/design-system';
import {
  configErrorAtom,
  exportPluginConfigAtom,
  handlePluginConfigResetAtom,
  importPluginConfigAtom,
  updatePluginConfig,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  return (
    <DesignSystemConfigFooter
      t={t}
      resetAtom={handlePluginConfigResetAtom}
      exportAtom={exportPluginConfigAtom}
      importAtom={importPluginConfigAtom}
      updateAtom={updatePluginConfig}
      configErrorAtom={configErrorAtom}
      labels={{
        moreActions: 'その他の操作',
        exportConfig: '設定をエクスポート',
        importConfig: '設定をインポート',
        resetConfig: '設定をリセット',
        resetDialogTitle: '設定をリセットしますか？',
        resetDialogMessage:
          'すべての共通設定およびスペースボタン設定が初期状態に戻ります（保存するまで確定されません）。',
        resetCancel: 'キャンセル',
        resetConfirm: 'リセットする',
        closeDialog: '閉じる',
      }}
    />
  );
}
