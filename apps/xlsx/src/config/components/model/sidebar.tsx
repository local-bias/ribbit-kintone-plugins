import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtom } from 'jotai';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { resolvePresetLabel } from '@/lib/presets';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const SidebarLabel: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  const label = resolvePresetLabel(condition, index, t('common.config.sidebar.tab.defaultLabel'));
  return (
    <div className='min-w-0'>
      <div className='text-2xs leading-4 text-fg-subtle'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
      <div className='truncate'>{label}</div>
    </div>
  );
};

const Sidebar: FC = () => {
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);

  const handleAfterDelete = useCallback(
    (deletedId: string) => {
      if (selectedConditionId === deletedId) {
        setSelectedConditionId(null);
      }
    },
    [selectedConditionId, setSelectedConditionId]
  );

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
      onAfterDelete={handleAfterDelete}
      renderLabel={({ condition, index }) => <SidebarLabel condition={condition} index={index} />}
    />
  );
};

export default Sidebar;
