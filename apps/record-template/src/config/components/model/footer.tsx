import { ConfigFooter } from '@repo/design-system';
import { loadingAtom } from '@repo/jotai';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  exportPluginConfigAtom,
  handlePluginConfigResetAtom,
  importPluginConfigAtom,
  updatePluginConfig,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  const saving = useAtomValue(loadingAtom);
  const save = useSetAtom(updatePluginConfig);
  const reset = useSetAtom(handlePluginConfigResetAtom);
  const exportConfig = useSetAtom(exportPluginConfigAtom);
  const importConfig = useSetAtom(importPluginConfigAtom);

  return (
    <ConfigFooter
      saving={saving}
      onSave={() => {
        void save();
      }}
      onExport={exportConfig}
      onImport={importConfig}
      onReset={reset}
      labels={{
        save: t('common.config.button.save'),
        back: t('common.config.button.return'),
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
