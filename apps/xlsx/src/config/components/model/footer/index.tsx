import { ConfigFooter } from '@repo/plugin/react/toast';
import {
  handlePluginConfigExportAtom,
  handlePluginConfigImportAtom,
  handlePluginConfigResetAtom,
  handlePluginConfigSaveAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  return (
    <ConfigFooter
      t={t}
      resetAtom={handlePluginConfigResetAtom}
      exportAtom={handlePluginConfigExportAtom}
      importAtom={handlePluginConfigImportAtom}
      updateAtom={handlePluginConfigSaveAtom}
    />
  );
}
