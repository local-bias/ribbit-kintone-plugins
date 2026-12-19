import { DesignSystemConfigFooter } from '@repo/plugin/design-system';
import {
  handlePluginConfigExportAtom,
  handlePluginConfigImportAtom,
  handlePluginConfigResetAtom,
  handlePluginConfigSaveAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  return (
    <DesignSystemConfigFooter
      t={t}
      resetAtom={handlePluginConfigResetAtom}
      exportAtom={handlePluginConfigExportAtom}
      importAtom={handlePluginConfigImportAtom}
      updateAtom={handlePluginConfigSaveAtom}
    />
  );
}
