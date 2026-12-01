import { ConfigSidebar } from '@repo/plugin/react';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet, type PluginCondition } from '@/lib/plugin';

const SidebarComponent: FC = () => {
  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { index, condition } = params;
    return (
      <div>
        <div className='text-[11px] leading-4 text-gray-400'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
        <div>{condition?.targetFieldCode ?? t('common.config.sidebar.tab.defaultLabel')}</div>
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
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default function Sidebar() {
  return (
    <PluginErrorBoundary>
      <SidebarComponent />
    </PluginErrorBoundary>
  );
}
