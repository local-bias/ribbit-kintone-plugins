import { Badge } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const Label: FC<{ condition: PluginCondition; index: number; active: boolean }> = ({
  condition,
  index,
  active,
}) => (
  <div className='min-w-0'>
    <div className='flex items-center gap-1.5'>
      <span className={`text-2xs leading-4 ${active ? 'text-primary/80' : 'text-fg-subtle'}`}>
        {`${t('common.config.sidebar.tab.label')}${index + 1}`}
      </span>
      <Badge tone={condition.executionMode === 'auto' ? 'primary' : 'neutral'}>
        {condition.executionMode === 'auto' ? 'AUTO' : 'SPEC'}
      </Badge>
    </div>
    <div
      className={`truncate text-sm leading-5 ${active ? 'font-medium text-primary' : 'text-fg'}`}
    >
      {condition.memo || condition.buttonLabel || t('common.config.sidebar.tab.defaultLabel')}
    </div>
  </div>
);

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (labelParams: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label {...labelParams} />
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
      renderLabel={renderLabel}
      showCommonTab={true}
    />
  );
};

export default Sidebar;
