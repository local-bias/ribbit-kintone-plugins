import { Skeleton } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';
import { customViewsAtom } from '../states/kintone';

const AwaitedLabel: FC<{ condition: PluginCondition; active: boolean }> = ({
  condition,
  active,
}) => {
  const views = useAtomValue(customViewsAtom);
  const found = Object.values(views).find((view) => view.id === condition.viewId);
  return (
    <div
      className={`truncate text-sm leading-5 ${active ? 'font-medium text-primary' : 'text-fg'}`}
    >
      {found?.name ?? t('config.app.sidebar.label.default')}
    </div>
  );
};

const Label: FC<{ condition: PluginCondition; index: number; active: boolean }> = ({
  condition,
  index,
  active,
}) => {
  return (
    <div className='min-w-0'>
      <div className={`text-2xs leading-4 ${active ? 'text-primary/80' : 'text-fg-subtle'}`}>
        {t('config.app.sidebar.label.heading')}
        {index + 1}
      </div>
      <Suspense fallback={<Skeleton width='sm' height='sm' />}>
        <AwaitedLabel condition={condition} active={active} />
      </Suspense>
    </div>
  );
};

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label {...params} />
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
      showCommonTab={false}
      labels={{
        appendButton: t('config.app.sidebar.append-button.label'),
      }}
    />
  );
};

export default Sidebar;
