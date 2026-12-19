import { Skeleton } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { customViewsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const views = useAtomValue(customViewsAtom);
  const found = Object.values(views).find((view) => view.id === condition.viewId);
  return <>{`${found?.name ?? t('common.config.sidebar.tab.defaultLabel')}`}</>;
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => (
  <div className='min-w-0'>
    <div className='text-2xs leading-4 text-fg-muted'>
      {t('common.config.sidebar.tab.label')}
      {index + 1}
    </div>
    <div className='truncate text-sm text-fg'>
      <Suspense fallback={<Skeleton width='sm' height='sm' />}>
        <AwaitedLabel condition={condition} />
      </Suspense>
    </div>
  </div>
);

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label condition={params.condition} index={params.index} />
    ),
    []
  );

  const parseCondition = useCallback((parsed: unknown): PluginCondition | null => {
    const result = LatestPluginConditionSchema.safeParse(parsed);
    return result.success ? result.data : null;
  }, []);

  return (
    <DesignSystemConfigSidebar
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      parseCondition={parseCondition}
      showCommonTab={false}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
