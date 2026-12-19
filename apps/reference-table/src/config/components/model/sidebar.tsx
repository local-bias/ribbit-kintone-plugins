import { Skeleton } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { kintoneAppsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const apps = useAtomValue(kintoneAppsAtom);
  const app = apps.find((a) => String(a.appId) === String(condition.relatedAppId));
  const appName = app?.name ?? null;
  const subtableCode = condition.relatedSubtableCode;

  if (!appName && !subtableCode) {
    return <>{t('common.config.sidebar.tab.defaultLabel')}</>;
  }

  return (
    <>
      {appName || t('common.config.sidebar.tab.defaultLabel')}
      {subtableCode && <span className='text-xs text-fg-muted'> / {subtableCode}</span>}
    </>
  );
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

function Sidebar() {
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
}

export default Sidebar;
