import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';
import { allAppViewsAtom } from '../states/kintone';

const SidebarLabel: FC<{ viewId: string }> = ({ viewId }) => {
  const allViews = useAtomValue(allAppViewsAtom);
  const view = Object.values(allViews).find((v) => v.id === viewId);
  return <>{view?.name ?? t('config.sidebar.notSet')}</>;
};

const Sidebar: FC = () => {
  const renderLabel = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;

    return (
      <div className='min-w-0'>
        <div className='text-2xs leading-4 text-fg-subtle'>
          {t('config.sidebar.settingLabel', String(index + 1))}
        </div>
        <div className='truncate'>
          <Suspense fallback={<span>{t('config.sidebar.notSet')}</span>}>
            <SidebarLabel viewId={condition.viewId} />
          </Suspense>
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
        const result = LatestPluginConditionSchema.safeParse(parsed);
        return result.success ? result.data : null;
      }}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
