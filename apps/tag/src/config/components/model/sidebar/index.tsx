import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    ({ condition, index }: { condition: PluginCondition; index: number }) => (
      <div className='min-w-0'>
        <div className='text-2xs leading-4 text-fg-muted'>{`設定${index + 1}`}</div>
        <div className='truncate'>{condition.targetField || '未設定'}</div>
      </div>
    ),
    []
  );

  return (
    <DesignSystemConfigSidebar
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      parseCondition={(parsed) => {
        const result = LatestPluginConditionSchema.safeParse(parsed);
        return result.success ? result.data : null;
      }}
      showCommonTab={false}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
