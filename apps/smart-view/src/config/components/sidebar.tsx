import { Skeleton } from '@mui/material';
import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, validatePluginCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { customViewsAtom } from '../states/kintone';

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const views = useAtomValue(customViewsAtom);
  const found = Object.values(views).find((view) => view.id === condition.viewId);
  return <>{`${found?.name ?? t('config.app.sidebar.label.default')}`}</>;
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  return (
    <div>
      <div className='text-[11px] leading-4 text-gray-400'>
        {t('config.app.sidebar.label.heading')}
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

const Sidebar: FC = () => {
  const label = useCallback(
    (params: { condition: PluginCondition; index: number }) => <Label {...params} />,
    []
  );

  return (
    <ToastConfigSidebar
      t={t}
      appendButtonLabel={t('config.app.sidebar.append-button.label')}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={validatePluginCondition}
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default Sidebar;
