import { Badge } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const Label: FC<{ condition: PluginCondition; index: number; active: boolean }> = ({
  condition,
  index,
  active,
}) => {
  const title = condition.name.trim() || `${t('common.config.sidebar.tab.label')}${index + 1}`;
  const subtitle =
    condition.memo.trim() ||
    (condition.templateRecordId
      ? `テンプレート #${condition.templateRecordId}`
      : 'テンプレート未選択');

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
        {!condition.enabled && <Badge tone='neutral'>無効</Badge>}
      </div>
      <div className='mt-0.5 truncate text-2xs leading-4 text-fg-subtle'>{subtitle}</div>
      <div className='mt-1.5 flex flex-wrap gap-1'>
        {condition.detailOutput.enabled && <Badge tone='primary'>詳細</Badge>}
        {condition.indexOutput.enabled && (
          <Badge tone='neutral'>
            一覧/{condition.indexOutput.defaultMode === 'zip' ? 'ZIP' : '結合'}
          </Badge>
        )}
      </div>
    </div>
  );
};

const Sidebar: FC = () => {
  const renderLabel = useCallback(
    (params: { condition: PluginCondition; index: number; active: boolean }) => (
      <Label {...params} />
    ),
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
      renderLabel={renderLabel}
      showCommonTab
      labels={{
        appendButton: '帳票設定を追加',
        commonTab: '共通設定',
        contextCopy: 'この帳票設定をコピー',
        contextPaste: 'コピーした設定を貼り付け',
        contextDelete: 'この帳票設定を削除',
        dragHandle: 'ドラッグして並べ替え',
      }}
    />
  );
};

export default Sidebar;
