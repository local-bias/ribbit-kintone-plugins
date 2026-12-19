import { Badge } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { useSetAtom } from 'jotai';
import { type FC, useCallback } from 'react';
import {
  deleteConditionDraftAtom,
  selectedConditionIdAtom,
  sidebarConditionsAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const Label: FC<{ condition: PluginCondition; index: number; active: boolean }> = ({
  condition,
  index,
  active,
}) => {
  const title =
    condition.profileKey.trim() || `${t('common.config.sidebar.tab.label')}${index + 1}`;
  const subtitle = condition.memo.trim() || condition.urlPrefix.trim() || t('config.sidebar.unset');

  return (
    <div className='min-w-0'>
      <div className='flex flex-wrap items-center gap-1.5'>
        <span
          className={`max-w-40 truncate text-sm font-semibold ${
            !condition.enabled ? 'text-fg-subtle' : active ? 'text-primary' : 'text-fg'
          }`}
        >
          {title}
        </span>
        {!condition.enabled && <Badge tone='neutral'>{t('config.sidebar.disabledBadge')}</Badge>}
      </div>
      <div className='mt-0.5 truncate text-2xs leading-4 text-fg-subtle'>{subtitle}</div>
      {condition.methods.length > 0 && (
        <div className='mt-1.5 flex flex-wrap gap-1'>
          {condition.methods.map((method) => (
            <Badge key={method} tone='primary' mono>
              {method}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
};

const Sidebar: FC = () => {
  const deleteConditionDraft = useSetAtom(deleteConditionDraftAtom);

  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label {...params} />
    ),
    []
  );

  return (
    <DesignSystemConfigSidebar
      t={t}
      conditionsAtom={sidebarConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      parseCondition={(parsed) => {
        const result = LatestPluginConditionSchema.safeParse(parsed);
        return result.success && isPluginConditionMet(result.data) ? result.data : null;
      }}
      onAfterDelete={deleteConditionDraft}
      copyErrorMessage={t('config.form.snippet.copyFailed')}
      renderLabel={renderLabel}
      showCommonTab={false}
      labels={{
        appendButton: t('config.sidebar.append'),
        contextCopy: t('config.sidebar.contextCopy'),
        contextPaste: t('config.sidebar.contextPaste'),
        contextDelete: t('config.sidebar.contextDelete'),
        dragHandle: t('config.sidebar.dragHandle'),
      }}
    />
  );
};

export default Sidebar;
