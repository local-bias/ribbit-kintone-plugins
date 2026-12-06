import { ConfigSidebar } from '@repo/plugin/react';
import { useAtomValue } from 'jotai';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { isProd } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';
import { getNewCondition, validateCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { allAppViewsAtom } from '../states/kintone';

const SidebarLabel: FC<{ viewId: string }> = ({ viewId }) => {
  const allViews = useAtomValue(allAppViewsAtom);
  const view = Object.values(allViews).find((view) => view.id === viewId);
  return <>{view?.name ?? t('config.sidebar.notSet')}</>;
};

const isPluginConditionMet = (condition: PluginCondition): boolean => {
  try {
    validateCondition(condition);
    return true;
  } catch (error) {
    !isProd && console.error(error);
    return false;
  }
};

const Sidebar: FC = () => {
  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;

    return (
      <div>
        <div className='text-[11px] text-gray-400'>
          {t('config.sidebar.settingLabel', String(index + 1))}
        </div>
        <div>
          <SidebarLabel viewId={condition.viewId} />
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
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default Sidebar;
