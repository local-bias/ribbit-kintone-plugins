import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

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
  <div>
    <div style={{ fontSize: 11, lineHeight: '16px', color: '#9ca3af' }}>
      {t('common.config.sidebar.tab.label')}
      {index + 1}
    </div>
    <div style={{ fontSize: 14, color: '#4b5563' }}>{getConditionLabel(condition)}</div>
  </div>
);

const Sidebar: FC = () => {
  const label = useCallback(
    (labelParams: { condition: PluginCondition; index: number }) => <Label {...labelParams} />,
    []
  );

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab={true}
      labelComponent={label}
    />
  );
};

export default Sidebar;
