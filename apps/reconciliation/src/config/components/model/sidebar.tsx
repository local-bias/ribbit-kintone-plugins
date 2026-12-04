import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => (
  <div>
    <div style={{ fontSize: 11, lineHeight: '16px', color: '#9ca3af' }}>
      {t('common.config.sidebar.tab.label')}
      {index + 1}
    </div>
    <div style={{ fontSize: 14, color: '#374151', fontWeight: 500 }}>
      {condition.name || t('config.sidebar.untitled')}
    </div>
  </div>
);

const Sidebar: FC = () => {
  const label = useCallback(
    (labelParams: { condition: PluginCondition; index: number }) => <Label {...labelParams} />,
    []
  );

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default Sidebar;
