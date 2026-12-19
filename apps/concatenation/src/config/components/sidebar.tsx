import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import type { FC } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';

const Sidebar: FC = () => {
  return (
    <DesignSystemConfigSidebar<Plugin.Condition>
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      showCommonTab={false}
      renderLabel={({ condition, index }) => (
        <div className='min-w-0'>
          <div className='text-2xs leading-4 text-fg-subtle'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
          <div className='truncate'>
            {condition.targetField || t('common.config.sidebar.tab.defaultLabel')}
          </div>
        </div>
      )}
    />
  );
};

export default Sidebar;
