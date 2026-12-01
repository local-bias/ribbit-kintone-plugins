import { BundledSidebar } from '@repo/kintone-react';
import { toast } from '@repo/ui/web-components';
import { useAtom, useAtomValue } from 'jotai';
import { useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { kintoneAppsState } from '../states/kintone';

function ConditionLabel({ condition, index }: { condition: PluginCondition; index: number }) {
  const allApps = useAtomValue(kintoneAppsState);
  const targetApp = allApps.find((app) => app.appId === condition.dstAppId);
  return (
    <div>
      <div style={{ fontSize: '11px', lineHeight: '16px', color: '#9ca3af' }}>
        {`${t('common.config.sidebar.tab.label')}${index + 1}`}
      </div>
      <div>
        {targetApp?.name || condition.dstAppId || t('common.config.sidebar.tab.defaultLabel')}
      </div>
    </div>
  );
}

function Sidebar() {
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const label = useCallback(
    (params: { condition: PluginCondition; index: number }) => (
      <ConditionLabel condition={params.condition} index={params.index} />
    ),
    []
  );

  const onSelectedConditionChange = (condition: PluginCondition | null) => {
    setSelectedConditionId(condition?.id ?? null);
  };

  const onConditionDelete = () => {
    toast.success(t('common.config.toast.onConditionDelete'));
  };

  return (
    <BundledSidebar
      conditions={conditions}
      setConditions={setConditions}
      getNewCondition={getNewCondition}
      labelComponent={label}
      onSelectedConditionChange={onSelectedConditionChange}
      selectedConditionId={selectedConditionId}
      commonTab
      onConditionDelete={onConditionDelete}
      context={{
        onCopy: () => {
          toast.success(t('common.config.sidebar.context.onCopy'));
        },
        onPaste: () => {
          toast.success(t('common.config.sidebar.context.onPaste'));
          return null;
        },
        onPasteValidation: (_condition) => true, // WIP
        onPasteValidationError: () => {
          toast.error(t('common.config.sidebar.context.onPasteFailure'));
        },
      }}
    />
  );
}

export default Sidebar;
