import { silentConfigNotifier, ToastConfigSidebar } from '@repo/plugin/react/toast';
import { useSetAtom } from 'jotai';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import { resolvePresetLabel } from '@/lib/presets';
import type { PluginCondition } from '@/schema/plugin-config';

const SidebarLabel: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  const label = resolvePresetLabel(condition, index, t('common.config.sidebar.tab.defaultLabel'));
  return (
    <div>
      <div className='text-[11px] leading-4 text-gray-400'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
      <div>{label}</div>
    </div>
  );
};

const Sidebar: FC = () => {
  const setSelectedConditionId = useSetAtom(selectedConditionIdAtom);

  const label = useCallback(
    ({ condition, index }: { condition: PluginCondition; index: number }) => (
      <SidebarLabel condition={condition} index={index} />
    ),
    []
  );

  const handleConditionDelete = useCallback(
    (deletedId: string) => {
      setSelectedConditionId((prev) => (prev === deletedId ? null : prev));
    },
    [setSelectedConditionId]
  );

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      labelComponent={label}
      notifier={silentConfigNotifier}
      onConditionDelete={handleConditionDelete}
    />
  );
};

export default Sidebar;
