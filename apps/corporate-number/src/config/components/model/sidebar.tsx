import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const getConditionLabel = (condition: PluginCondition): string => {
  if (condition.memo.trim()) {
    return condition.memo.trim();
  }
  const fields = [condition.corporateNumberFieldCode, condition.invoiceNumberFieldCode].filter(
    Boolean
  );
  if (fields.length === 0) {
    return t('common.config.sidebar.tab.defaultLabel');
  }
  if (fields.length === 2 && fields[0] === fields[1]) {
    return fields[0] ?? t('common.config.sidebar.tab.defaultLabel');
  }
  return fields.join(' / ');
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => (
  <div className='min-w-0'>
    <div className='text-2xs leading-4 text-fg-muted'>
      {t('common.config.sidebar.tab.label')}
      {index + 1}
    </div>
    <div className='truncate text-sm text-fg'>{getConditionLabel(condition)}</div>
  </div>
);

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (labelParams: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label condition={labelParams.condition} index={labelParams.index} />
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
      showCommonTab={true}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
