import { ConfirmDialog } from '@repo/design-system';
import { DesignSystemConfigFooter } from '@repo/plugin/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  cancelFullDeleteConfirmationAtom,
  configErrorAtom,
  confirmFullDeleteSaveAtom,
  exportPluginConfigAtom,
  handlePluginConfigResetAtom,
  importPluginConfigAtom,
  pendingFullDeleteConfirmationAtom,
  updatePluginConfig,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  const pendingFullDelete = useAtomValue(pendingFullDeleteConfirmationAtom);
  const cancelFullDelete = useSetAtom(cancelFullDeleteConfirmationAtom);
  const confirmFullDeleteSave = useSetAtom(confirmFullDeleteSaveAtom);

  return (
    <DesignSystemConfigFooter
      t={t}
      resetAtom={handlePluginConfigResetAtom}
      exportAtom={exportPluginConfigAtom}
      importAtom={importPluginConfigAtom}
      updateAtom={updatePluginConfig}
      configErrorAtom={configErrorAtom}
      labels={{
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
    >
      <ConfirmDialog
        open={pendingFullDelete !== null}
        onClose={cancelFullDelete}
        onConfirm={() => {
          void confirmFullDeleteSave().catch(() => {});
        }}
        title={t('config.footer.fullDeleteDialogTitle')}
        description={t('config.footer.fullDeleteDialogMessage')}
        confirmLabel={t('config.footer.fullDeleteConfirm')}
        cancelLabel={t('config.footer.resetCancel')}
        closeLabel={t('config.dialog.close')}
        tone='destructive'
      />
    </DesignSystemConfigFooter>
  );
}
