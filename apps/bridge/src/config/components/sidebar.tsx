import { ToastConfigSidebar } from '@repo/plugin/react/toast';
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
    <div>
      <div style={{ fontSize: '11px', lineHeight: '16px', color: '#9ca3af' }}>
        {`${t('common.config.sidebar.tab.label')}${index + 1}`}
      </div>
      <div>
        {targetApp?.name || condition.dstAppId || t('common.config.sidebar.tab.defaultLabel')}
      </div>
    </div>
  );
}

const isPluginConditionMet = (condition: PluginCondition): boolean =>
  LatestPluginConditionSchema.safeParse(condition).success;

function Sidebar() {
  const label = useCallback(
    (params: { condition: PluginCondition; index: number }) => (
      <ConditionLabel condition={params.condition} index={params.index} />
    ),
    []
  );

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab
      labelComponent={label}
    />
  );
}

export default Sidebar;
