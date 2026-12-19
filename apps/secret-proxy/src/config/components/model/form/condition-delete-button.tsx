import { DesignSystemConditionDeleteButton } from '@repo/plugin/design-system';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function ConditionDeleteButton() {
  return (
    <DesignSystemConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
      labels={{
        button: t('config.condition.deleteButton'),
        dialogTitle: t('config.condition.deleteDialogTitle'),
        dialogMessage: t('config.condition.deleteDialogMessage'),
        confirm: t('config.condition.deleteButton'),
        cancel: t('config.footer.resetCancel'),
        close: t('config.dialog.close'),
      }}
    />
  );
}
