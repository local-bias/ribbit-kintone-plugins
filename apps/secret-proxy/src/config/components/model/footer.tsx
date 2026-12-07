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
      onSave={save}
      onExport={exportConfig}
      onImport={importConfig}
      onReset={reset}
      labels={{
        save: t('common.config.button.save'),
        back: t('common.config.button.return'),
        moreActions: t('config.footer.moreActions'),
        exportConfig: t('config.footer.exportConfig'),
        importConfig: t('config.footer.importConfig'),
        resetConfig: t('config.footer.resetConfig'),
        resetDialogTitle: t('config.footer.resetDialogTitle'),
        resetDialogMessage: t('config.footer.resetDialogMessage'),
        resetCancel: t('config.footer.resetCancel'),
        resetConfirm: t('config.footer.resetConfirm'),
        closeDialog: t('config.dialog.close'),
      }}
    />
  );
}
