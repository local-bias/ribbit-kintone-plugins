import { Skeleton } from '@mui/material';
import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { kintoneAppsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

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
      {subtableCode && <span className='text-xs text-gray-400'> / {subtableCode}</span>}
    </>
  );
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  return (
    <div>
      <div className='text-[11px] leading-4 text-gray-400'>
        {t('common.config.sidebar.tab.label')}
        {index + 1}
      </div>
      <div className='text-sm text-gray-600'>
        <Suspense fallback={<Skeleton variant='text' width={120} />}>
          <AwaitedLabel condition={condition} />
        </Suspense>
      </div>
    </div>
  );
};

function Sidebar() {
  const label = useCallback(
    (params: { condition: PluginCondition; index: number }) => <Label {...params} />,
    []
  );

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab={false}
      labelComponent={label}
    />
  );
}

export default Sidebar;
