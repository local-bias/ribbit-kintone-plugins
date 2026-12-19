import { DesignSystemConfigFooter } from '@repo/plugin/design-system';
import {
  exportPluginConfigAtom,
  handlePluginConfigResetAtom,
  handlePluginConfigUpdateAtom,
  importPluginConfigAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  return (
    <DesignSystemConfigFooter
      t={t}
      resetAtom={handlePluginConfigResetAtom}
      exportAtom={exportPluginConfigAtom}
      importAtom={importPluginConfigAtom}
      updateAtom={handlePluginConfigUpdateAtom}
    />
  );
}
