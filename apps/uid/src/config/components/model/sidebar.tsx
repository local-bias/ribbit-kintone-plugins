import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { appFieldsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, type PluginCondition, PluginConditionV1Schema } from '@/lib/plugin';

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const fields = useAtomValue(appFieldsAtom);
  const found = fields.find((field) => field.code === condition.fieldCode);
  return <>{`${(found?.label ?? condition.fieldCode) || '未設定'}`}</>;
};

const SidebarLabel: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  return (
    <div className='min-w-0'>
      <div className='text-2xs leading-4 text-fg-subtle'>
        {t('common.config.sidebar.tab.label')}
        {index + 1}
      </div>
      <div className='truncate text-sm leading-5 text-fg-muted'>
        <Suspense fallback={<>{condition.fieldCode || '未設定'}</>}>
          <AwaitedLabel condition={condition} />
        </Suspense>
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
      showCommonTab={false}
      parseCondition={(parsed) => {
        const result = PluginConditionV1Schema.safeParse(parsed);
        return result.success ? result.data : null;
      }}
      renderLabel={({ condition, index }) => <SidebarLabel condition={condition} index={index} />}
    />
  );
};

export default Sidebar;
