import { DesignSystemConfigFooter } from '@repo/plugin/design-system';
import {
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
      labels={{
        moreActions: t('config.footer.moreActions'),
        exportConfig: t('config.footer.exportConfig'),
        importConfig: t('config.footer.importConfig'),
        resetConfig: t('config.footer.resetConfig'),
        resetDialogTitle: t('config.footer.resetDialogTitle'),
        resetDialogMessage: t('config.footer.resetDialogMessage'),
        resetCancel: t('config.footer.resetCancel'),
        resetConfirm: t('config.footer.resetConfirm'),
      }}
    />
  );
}
