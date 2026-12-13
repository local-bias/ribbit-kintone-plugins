import { Badge, ConfigConditionSidebar, rbToast } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { fieldLabelMapAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const ResolvedFieldLabel: FC<{
  condition: PluginCondition;
  active: boolean;
}> = ({ condition, active }) => {
  const labelMap = useAtomValue(fieldLabelMapAtom);
  const fieldLabel = condition.targetFieldCode
    ? (labelMap.get(condition.targetFieldCode) ?? condition.targetFieldCode)
    : t('common.config.sidebar.tab.defaultLabel');

  return (
    <div
      className={`truncate text-sm leading-5 ${active ? 'font-medium text-primary' : 'text-fg'}`}
    >
      {fieldLabel}
    </div>
  );
};

const SidebarRowLabel: FC<{
  condition: PluginCondition;
  index: number;
  active: boolean;
}> = ({ condition, index, active }) => {
  const fallbackLabel = condition.targetFieldCode || t('common.config.sidebar.tab.defaultLabel');

  return (
    <div className='min-w-0'>
      <div className='flex flex-wrap items-center gap-1.5'>
        <span className={`text-2xs leading-4 ${active ? 'text-primary/80' : 'text-fg-subtle'}`}>
          {`${t('common.config.sidebar.tab.label')}${index + 1}`}
        </span>
        {condition.targetSubtableCode && (
          <Badge tone='neutral'>{condition.targetSubtableCode}</Badge>
        )}
        {condition.calculations.length > 1 && (
          <Badge tone='primary'>{`${condition.calculations.length}${t('config.sidebar.rulesCount')}`}</Badge>
        )}
      </div>
      <Suspense
        fallback={
          <div
            className={`truncate text-sm leading-5 ${
              active ? 'font-medium text-primary' : 'text-fg'
            }`}
          >
            {fallbackLabel}
          </div>
        }
      >
        <ResolvedFieldLabel condition={condition} active={active} />
      </Suspense>
    </div>
  );
};

const Sidebar: FC = () => {
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);

  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <SidebarRowLabel {...params} />
    ),
    []
  );

  const handleAppend = () => {
    const next = getNewCondition();
    setConditions((prev) => [...prev, next]);
    setSelectedConditionId(next.id);
  };

  const handleDelete = (deletedId: string) => {
    if (conditions.length <= 1) {
      return;
    }
    const nextList = conditions.filter((c) => c.id !== deletedId);
    setConditions(nextList);
    if (selectedConditionId === deletedId) {
      setSelectedConditionId(nextList[0]?.id ?? null);
    }
    rbToast.success(t('common.config.toast.onConditionDelete'));
  };

  const handleCopy = async (condition: PluginCondition) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(condition));
      rbToast.success(t('common.config.sidebar.context.onCopy'));
    } catch {
      rbToast.error(t('config.sidebar.copyFailed'));
    }
  };

  const handlePaste = async (targetCondition: PluginCondition) => {
    try {
      const copied = await navigator.clipboard.readText();
      if (!copied) {
        return;
      }
      const parsedJson = JSON.parse(copied);
      const result = LatestPluginConditionSchema.safeParse(parsedJson);
      if (!result.success) {
        rbToast.error(t('common.config.sidebar.context.onPasteFailure'));
        return;
      }
      setConditions((prev) =>
        prev.map((c) =>
          c.id === targetCondition.id ? { ...result.data, id: targetCondition.id } : c
        )
      );
      rbToast.success(t('common.config.sidebar.context.onPaste'));
    } catch {
      rbToast.error(t('common.config.sidebar.context.onPasteFailure'));
    }
  };

  return (
    <ConfigConditionSidebar
      conditions={conditions}
      selectedId={selectedConditionId}
      onSelect={(condition) => {
        if (condition) {
          setSelectedConditionId(condition.id);
        }
      }}
      onAppend={handleAppend}
      onReorder={(nextConditions) => setConditions(nextConditions)}
      onDelete={handleDelete}
      onCopy={handleCopy}
      onPaste={handlePaste}
      renderLabel={renderLabel}
      showCommonTab={false}
    />
  );
};

export default Sidebar;
