import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { FORMAT_LABEL_MAP } from '@/lib/image';
import {
  getNewCondition,
  LatestPluginConditionSchema,
  type PluginCondition,
} from '@/schema/plugin-config';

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
  <div className='min-w-0'>
    <div className='text-2xs leading-4 text-fg-muted'>
      {t('common.config.sidebar.tab.label')}
      {index + 1} · {FORMAT_LABEL_MAP[condition.imageFormat]}
    </div>
    <div className='truncate text-sm text-fg'>
      {condition.memo || buildFallbackLabel(condition)}
    </div>
  </div>
);

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (labelParams: { condition: PluginCondition; index: number }) => <Label {...labelParams} />,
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
      showCommonTab={false}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
