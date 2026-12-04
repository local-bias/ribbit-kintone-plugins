import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { FORMAT_LABEL_MAP } from '@/lib/image';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const buildFallbackLabel = (condition: PluginCondition): string => {
  if (condition.targetSpaceId && condition.targetFileFieldCode) {
    return `${condition.targetSpaceId} → ${condition.targetFileFieldCode}`;
  }
  if (condition.targetSpaceId) {
    return condition.targetSpaceId;
  }
  if (condition.targetFileFieldCode) {
    return condition.targetFileFieldCode;
  }
  return t('common.config.sidebar.tab.defaultLabel');
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => (
  <div>
    <div style={{ fontSize: 11, lineHeight: '16px', color: '#9ca3af' }}>
      {t('common.config.sidebar.tab.label')}
      {index + 1} · {FORMAT_LABEL_MAP[condition.imageFormat]}
    </div>
    <div style={{ fontSize: 14, color: '#4b5563' }}>
      {condition.memo || buildFallbackLabel(condition)}
    </div>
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
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default Sidebar;
