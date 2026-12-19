import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

export default function Sidebar() {
  return (
    <DesignSystemConfigSidebar<PluginCondition>
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      showCommonTab
      parseCondition={(parsed) => {
        const result = LatestPluginConditionSchema.safeParse(parsed);
        return result.success ? result.data : null;
      }}
      renderLabel={({ condition, index }) => (
        <div className='min-w-0'>
          <div className='text-2xs leading-4 text-fg-subtle'>
            {`${t('common.config.sidebar.tab.label')}${index + 1}`}
          </div>
          <div className='truncate'>
            {condition.memo || t('common.config.sidebar.tab.defaultLabel')}
          </div>
        </div>
      )}
    />
  );
}
