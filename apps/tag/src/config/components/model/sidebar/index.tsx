import { ConfigSidebar } from '@repo/plugin/react';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const isPluginConditionMet = (condition: PluginCondition): boolean =>
  LatestPluginConditionSchema.safeParse(condition).success;

const Sidebar: FC = () => {
  const label = useCallback(
    ({ condition, index }: { condition: PluginCondition; index: number }) => (
      <div>
        <div className='text-[11px] text-gray-400'>{`設定${index + 1}`}</div>
        <div>{condition.targetField || '未設定'}</div>
      </div>
    ),
    []
  );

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
