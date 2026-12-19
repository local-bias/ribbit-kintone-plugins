import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';
import { kintoneAppsState } from '../states/kintone';

function ConditionLabel({ condition, index }: { condition: PluginCondition; index: number }) {
  const allApps = useAtomValue(kintoneAppsState);
  const targetApp = allApps.find((app) => app.appId === condition.dstAppId);
  return (
    <div className='flex flex-col gap-0.5'>
      <div className='text-2xs leading-4 text-fg-subtle'>
        {`${t('common.config.sidebar.tab.label')}${index + 1}`}
      </div>
      <div className='text-sm'>
        {targetApp?.name || condition.dstAppId || t('common.config.sidebar.tab.defaultLabel')}
      </div>
    </div>
  );
}

const parseCondition = (parsed: unknown): PluginCondition | null => {
  const result = LatestPluginConditionSchema.safeParse(parsed);
  return result.success ? result.data : null;
};

function Sidebar() {
  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number }) => (
      <ConditionLabel condition={params.condition} index={params.index} />
    ),
    []
  );

  return (
    <DesignSystemConfigSidebar
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      parseCondition={parseCondition}
      showCommonTab
      renderLabel={renderLabel}
    />
  );
}

export default Sidebar;
