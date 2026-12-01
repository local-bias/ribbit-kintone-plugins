import { Skeleton } from '@mui/material';
import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { customViewsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const views = useAtomValue(customViewsAtom);
  const found = Object.values(views).find((view) => view.id === condition.viewId);
  return <>{`${found?.name ?? t('common.config.sidebar.tab.defaultLabel')}`}</>;
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  return (
    <div>
      <div style={{ fontSize: 11, lineHeight: '16px', color: '#9ca3af' }}>
        {t('common.config.sidebar.tab.label')}
        {index + 1}
      </div>
      <div style={{ fontSize: 14, color: '#4b5563' }}>
        <Suspense fallback={<Skeleton variant='text' width={120} />}>
          <AwaitedLabel condition={condition} />
        </Suspense>
      </div>
    </div>
  );
};

const Sidebar: FC = () => {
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
};

export default Sidebar;
