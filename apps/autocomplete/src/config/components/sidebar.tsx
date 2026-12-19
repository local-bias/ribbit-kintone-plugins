import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, LatestPluginConfigSchema, type PluginCondition } from '@/lib/plugin';

const Sidebar: FC = () => {
  const renderLabel = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { index, condition } = params;
    return (
      <div className='min-w-0'>
        <div className='text-2xs leading-4 text-fg-muted'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
        <div className='truncate'>
          {condition?.targetFieldCode || t('common.config.sidebar.tab.defaultLabel')}
        </div>
      </div>
    );
  }, []);

  return (
    <DesignSystemConfigSidebar
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      parseCondition={(parsed) => {
        const result = LatestPluginConfigSchema.shape.conditions.element.safeParse(parsed);
        return result.success ? result.data : null;
      }}
      showCommonTab={false}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
