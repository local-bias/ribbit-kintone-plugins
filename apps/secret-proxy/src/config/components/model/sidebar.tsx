import { Badge, ConfigConditionSidebar, rbToast } from '@repo/design-system';
import { useAtom, useSetAtom } from 'jotai';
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
          className={`max-w-[160px] truncate text-[13.5px] font-semibold ${
            !condition.enabled ? 'text-fg-subtle' : active ? 'text-primary' : 'text-fg'
          }`}
        >
          {title}
        </span>
        {!condition.enabled && <Badge tone='neutral'>{t('config.sidebar.disabledBadge')}</Badge>}
      </div>
      <div className='mt-0.5 truncate text-[11px] leading-[16px] text-fg-subtle'>{subtitle}</div>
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
  const [conditions, setConditions] = useAtom(sidebarConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const deleteConditionDraft = useSetAtom(deleteConditionDraftAtom);

  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label {...params} />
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
    deleteConditionDraft(deletedId);
    rbToast.success(t('common.config.toast.onConditionDelete'));
  };

  const handleCopy = async (condition: PluginCondition) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(condition));
      rbToast.success(t('common.config.sidebar.context.onCopy'));
    } catch {
      rbToast.error(t('config.form.snippet.copyFailed'));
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
      if (!result.success || !isPluginConditionMet(result.data)) {
        rbToast.error(t('common.config.sidebar.context.onPasteFailure'));
        return;
      }
      const validated = result.data;
      setConditions((prev) =>
        prev.map((c) =>
          c.id === targetCondition.id ? { ...validated, id: targetCondition.id } : c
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
      onSelect={(condition) => setSelectedConditionId(condition?.id ?? null)}
      onAppend={handleAppend}
      onReorder={(nextConditions) => setConditions(nextConditions)}
      onDelete={handleDelete}
      onCopy={handleCopy}
      onPaste={handlePaste}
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
