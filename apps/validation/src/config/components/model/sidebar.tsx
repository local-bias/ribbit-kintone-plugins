import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const SidebarLabel: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  const fields = useAtomValue(currentAppFieldsAtom);
  const fieldLabel =
    fields.find((field) => field.code === condition.fieldCode)?.label ??
    (condition.fieldCode || t('common.config.sidebar.tab.defaultLabel'));

  return (
    <div className='min-w-0'>
      <div className='text-2xs leading-4 text-fg-subtle'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
      <div className='truncate'>{fieldLabel}</div>
    </div>
  );
};

const SidebarLabelFallback: FC<{ condition: PluginCondition; index: number }> = ({
  condition,
  index,
}) => {
  return (
    <div className='min-w-0'>
      <div className='text-2xs leading-4 text-fg-subtle'>{`${t('common.config.sidebar.tab.label')}${index + 1}`}</div>
      <div className='truncate'>
        {condition.fieldCode || t('common.config.sidebar.tab.defaultLabel')}
      </div>
    </div>
  );
};

const Sidebar: FC = () => {
  return (
    <DesignSystemConfigSidebar<PluginCondition>
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      showCommonTab
      parseCondition={(parsed) => {
        const result = LatestPluginConditionSchema.safeParse(parsed);
        return result.success ? result.data : null;
      }}
      renderLabel={({ condition, index }) => (
        <Suspense fallback={<SidebarLabelFallback condition={condition} index={index} />}>
          <SidebarLabel condition={condition} index={index} />
        </Suspense>
      )}
    />
  );
};

export default Sidebar;
