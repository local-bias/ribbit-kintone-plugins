import { ConfigSidebar } from '@repo/plugin/react';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const SidebarLabel: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const fieldLabel =
    fields.find((field) => field.code === condition.fieldCode)?.label ??
    (condition.fieldCode || t('common.config.sidebar.tab.defaultLabel'));

  return (
    <div>
      <div className='text-[11px] leading-4 text-gray-400'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
      <div>{fieldLabel}</div>
    </div>
  );
};

const SidebarLabelFallback: FC<{ condition: PluginCondition; index: number }> = ({
  condition,
  index,
}) => {
  return (
    <div>
      <div className='text-[11px] leading-4 text-gray-400'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
      <div>{condition.fieldCode || t('common.config.sidebar.tab.defaultLabel')}</div>
    </div>
  );
};

const Sidebar: FC = () => {
  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;
    return (
      <Suspense fallback={<SidebarLabelFallback condition={condition} index={index} />}>
        <SidebarLabel condition={condition} index={index} />
      </Suspense>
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
};

export default Sidebar;
