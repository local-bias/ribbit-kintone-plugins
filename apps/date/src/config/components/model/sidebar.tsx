import { Badge } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { fieldLabelMapAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const ResolvedFieldLabel: FC<{
  condition: PluginCondition;
  active: boolean;
}> = ({ condition, active }) => {
  const labelMap = useAtomValue(fieldLabelMapAtom);
  const fieldLabel = condition.targetFieldCode
    ? (labelMap.get(condition.targetFieldCode) ?? condition.targetFieldCode)
    : t('common.config.sidebar.tab.defaultLabel');

  return (
    <div
      className={`truncate text-sm leading-5 ${active ? 'font-medium text-primary' : 'text-fg'}`}
    >
      {fieldLabel}
    </div>
  );
};

const SidebarRowLabel: FC<{
  condition: PluginCondition;
  index: number;
  active: boolean;
}> = ({ condition, index, active }) => {
  const fallbackLabel = condition.targetFieldCode || t('common.config.sidebar.tab.defaultLabel');

  return (
    <div className='min-w-0'>
      <div className='flex flex-wrap items-center gap-1.5'>
        <span className={`text-2xs leading-4 ${active ? 'text-primary/80' : 'text-fg-subtle'}`}>
          {`${t('common.config.sidebar.tab.label')}${index + 1}`}
        </span>
        {condition.targetSubtableCode && (
          <Badge tone='neutral'>{condition.targetSubtableCode}</Badge>
        )}
        {condition.calculations.length > 1 && (
          <Badge tone='primary'>{`${condition.calculations.length}${t('config.sidebar.rulesCount')}`}</Badge>
        )}
      </div>
      <Suspense
        fallback={
          <div
            className={`truncate text-sm leading-5 ${
              active ? 'font-medium text-primary' : 'text-fg'
            }`}
          >
            {fallbackLabel}
          </div>
        }
      >
        <ResolvedFieldLabel condition={condition} active={active} />
      </Suspense>
    </div>
  );
};

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <SidebarRowLabel {...params} />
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
      copyErrorMessage={t('config.sidebar.copyFailed')}
      renderLabel={renderLabel}
      showCommonTab={false}
    />
  );
};

export default Sidebar;
