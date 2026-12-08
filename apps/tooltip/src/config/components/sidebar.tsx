import {
  Badge,
  ConfigConditionSidebar,
  type ConfigConditionSidebarMenuItem,
  rbToast,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Power } from 'lucide-react';
import { type FC, useCallback, useMemo } from 'react';
import {
  commonConfigAtom,
  conditionWarningsMapAtom,
  sanitizedPluginConditionsAtom,
  selectedConditionIdAtom,
  toggleConditionEnabledAtom,
} from '@/config/states/plugin';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { t } from '@/lib/i18n';
import { getNewCondition, resolveTooltipDesign, sanitizeCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const SidebarIcon: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const common = useAtomValue(commonConfigAtom);
  const { type, emoji, iconType, iconColor } = resolveTooltipDesign(condition, common);

  if (type === 'emoji') {
    return <span className='text-lg leading-none'>{emoji}</span>;
  }
  return <TooltipIcon iconType={iconType} iconColor={iconColor} iconSize='sm' />;
};

const SidebarRowLabel: FC<{
  condition: PluginCondition;
  index: number;
  active: boolean;
}> = ({ condition, index, active }) => {
  const warningsMap = useAtomValue(conditionWarningsMapAtom);
  const warningCount = warningsMap.get(condition.id)?.length ?? 0;
  const fieldLabel = condition.fieldCode || t('common.config.sidebar.tab.defaultLabel');

  return (
    <div className='grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3'>
      <SidebarIcon condition={condition} />
      <div className='min-w-0'>
        <div className='flex items-center gap-1.5'>
          <span className={`text-2xs leading-4 ${active ? 'text-primary/80' : 'text-fg-subtle'}`}>
            {`${t('common.config.sidebar.tab.label')}${index + 1}`}
          </span>
          {!condition.enabled && <Badge tone='neutral'>無効</Badge>}
          {condition.enabled && warningCount > 0 && <Badge tone='warning'>要確認</Badge>}
        </div>
        <div
          className={`truncate text-sm leading-5 ${
            !condition.enabled ? 'text-fg-subtle' : active ? 'font-medium text-primary' : 'text-fg'
          }`}
        >
          {fieldLabel}
        </div>
      </div>
    </div>
  );
};

const Sidebar: FC = () => {
  const [conditions, setConditions] = useAtom(sanitizedPluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const commonConfig = useAtomValue(commonConfigAtom);
  const toggleConditionEnabled = useSetAtom(toggleConditionEnabledAtom);

  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <SidebarRowLabel {...params} />
    ),
    []
  );

  const handleAppend = () => {
    const next = getNewCondition(commonConfig);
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
      rbToast.error('クリップボードへのコピーに失敗しました');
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
      const sanitized = sanitizeCondition({ ...result.data, id: targetCondition.id });
      setConditions((prev) => prev.map((c) => (c.id === targetCondition.id ? sanitized : c)));
      rbToast.success(t('common.config.sidebar.context.onPaste'));
    } catch {
      rbToast.error(t('common.config.sidebar.context.onPasteFailure'));
    }
  };

  const extraMenuItems = useMemo<readonly ConfigConditionSidebarMenuItem<PluginCondition>[]>(
    () => [
      {
        id: 'toggle-enabled',
        icon: (condition) => (
          <Power
            className={`size-4.5 ${condition.enabled ? 'text-warning-fg' : 'text-success-fg'}`}
            strokeWidth={1.5}
          />
        ),
        label: (condition) => (condition.enabled ? 'この設定を無効にする' : 'この設定を有効にする'),
        onSelect: (condition) => {
          toggleConditionEnabled(condition.id);
          rbToast.success(condition.enabled ? '設定を無効にしました' : '設定を有効にしました');
        },
      },
    ],
    [toggleConditionEnabled]
  );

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
      extraMenuItems={extraMenuItems}
      renderLabel={renderLabel}
      showCommonTab
      labels={{
        commonTab: t('common.config.sidebar.tab.common.label'),
      }}
    />
  );
};

export default Sidebar;
