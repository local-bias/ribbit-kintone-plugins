import { ConfigSidebar } from '@repo/plugin/react';
import { useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

function Sidebar() {
  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;
    return (
      <div>
        <div style={{ fontSize: '11px', lineHeight: '16px', color: '#9ca3af' }}>
          {`${t('common.config.sidebar.tab.label')}${index + 1}`}
        </div>
        <div>
          {condition.memo || condition.buttonLabel || t('common.config.sidebar.tab.defaultLabel')}
        </div>
      </div>
    );
  }, []);

  return (
    <ConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      labelComponent={label}
    />
  );
}

export default Sidebar;
