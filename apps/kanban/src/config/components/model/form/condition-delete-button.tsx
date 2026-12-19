import { DesignSystemConditionDeleteButton } from '@repo/plugin/design-system';
import { handlePluginConditionDeleteAtom, hasMultipleConditionsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function ConditionDeleteButton() {
  return (
    <DesignSystemConditionDeleteButton
      hasMultipleConditionsAtom={hasMultipleConditionsAtom}
      deleteConditionAtom={handlePluginConditionDeleteAtom}
      labels={{
        button: t('config.condition.delete.button'),
        dialogTitle: t('config.condition.delete.dialog.title'),
        dialogMessage: t('config.condition.delete.dialog.description'),
        confirm: t('config.condition.delete.dialog.confirm'),
        cancel: t('config.condition.delete.dialog.cancel'),
        close: t('desktop.close'),
      }}
    />
  );
}
