import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { useSetAtom } from 'jotai';
import { type FC, useCallback } from 'react';
import {
  deleteConditionDraftAtom,
  selectedConditionIdAtom,
  sidebarConditionsAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  const title =
    condition.profileKey.trim() || `${t('common.config.sidebar.tab.label')}${index + 1}`;
  const subtitle = condition.memo.trim() || condition.urlPrefix.trim() || t('config.sidebar.unset');

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: condition.enabled ? '#1f2937' : '#9ca3af',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 160,
          }}
        >
          {title}
        </span>
        {!condition.enabled && (
          <span
            style={{
              fontSize: 10,
              lineHeight: '16px',
              padding: '0 5px',
              borderRadius: 4,
              backgroundColor: '#e5e7eb',
              color: '#4b5563',
            }}
          >
            {t('config.sidebar.disabledBadge')}
          </span>
        )}
      </div>
      <div
        style={{
          fontSize: 11,
          lineHeight: '16px',
          color: '#6b7280',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          marginTop: 2,
        }}
      >
        {subtitle}
      </div>
      {condition.methods.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
          {condition.methods.map((method) => (
            <span
              key={method}
              style={{
                fontSize: 10,
                lineHeight: '14px',
                padding: '1px 5px',
                borderRadius: 3,
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontFamily: 'monospace',
              }}
            >
              {method}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const Sidebar: FC = () => {
  const deleteConditionDraft = useSetAtom(deleteConditionDraftAtom);

  const label = useCallback(
    (labelParams: { condition: PluginCondition; index: number }) => <Label {...labelParams} />,
    []
  );

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={sidebarConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab={false}
      labelComponent={label}
      onConditionDelete={deleteConditionDraft}
    />
  );
};

export default Sidebar;
