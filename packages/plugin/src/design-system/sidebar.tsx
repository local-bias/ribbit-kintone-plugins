import {
  ConfigConditionSidebar,
  type ConfigConditionSidebarLabels,
  type ConfigConditionSidebarMenuItem,
  rbToast,
  type SidebarConditionBase,
} from '@repo/design-system';
import { type PrimitiveAtom, useAtom, type WritableAtom } from 'jotai';
import type { RESET } from 'jotai/utils';
import type { ReactNode, SetStateAction } from 'react';

type SidebarTranslationKey =
  | 'common.config.sidebar.tab.common.label'
  | 'common.config.toast.onConditionDelete'
  | 'common.config.sidebar.context.onCopy'
  | 'common.config.sidebar.context.onPaste'
  | 'common.config.sidebar.context.onPasteFailure';

export interface DesignSystemConfigSidebarProps<T extends SidebarConditionBase> {
  t: (key: SidebarTranslationKey) => string;
  conditionsAtom: PrimitiveAtom<T[]>;
  selectedConditionIdAtom: WritableAtom<
    string | null,
    [typeof RESET | SetStateAction<string | null>],
    void
  >;
  getNewCondition: () => T;
  /**
   * 貼り付け時の JSON 検証・正規化（スキーマの `safeParse` 等）。
   * 不正データの場合は `null` を返すと貼り付け失敗トーストを表示して中断します。
   */
  parseCondition?: (parsed: unknown, targetCondition: T) => T | null;
  renderLabel: (params: { condition: T; index: number; active: boolean }) => ReactNode;
  showCommonTab?: boolean;
  /** 条件が 1 件のときに削除を禁止するか（既定: `true`） */
  preventDeleteLast?: boolean;
  /** 条件削除後に実行する後処理（ドラフト削除など） */
  onAfterDelete?: (deletedId: string) => void;
  /** クリップボードコピー失敗時のメッセージ */
  copyErrorMessage?: string;
  extraMenuItems?: readonly ConfigConditionSidebarMenuItem<T>[];
  labels?: Partial<ConfigConditionSidebarLabels>;
}

/**
 * `@repo/design-system` 採用プラグイン設定画面の共通条件サイドバー。
 * Jotai atom への追加・並べ替え・削除・クリップボードコピー／貼り付け（検証付き）・トースト通知を一括提供します。
 */
export function DesignSystemConfigSidebar<T extends SidebarConditionBase>({
  t,
  conditionsAtom,
  selectedConditionIdAtom,
  getNewCondition,
  parseCondition,
  renderLabel,
  showCommonTab = false,
  preventDeleteLast = true,
  onAfterDelete,
  copyErrorMessage = 'クリップボードへのコピーに失敗しました',
  extraMenuItems,
  labels,
}: DesignSystemConfigSidebarProps<T>) {
  const [conditions, setConditions] = useAtom(conditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);

  const handleAppend = () => {
    const next = getNewCondition();
    setConditions((prev) => [...prev, next]);
    setSelectedConditionId(next.id);
  };

  const handleDelete = (deletedId: string) => {
    if (preventDeleteLast && conditions.length <= 1) {
      return;
    }
    const nextList = conditions.filter((condition) => condition.id !== deletedId);
    setConditions(nextList);
    if (selectedConditionId === deletedId) {
      setSelectedConditionId(nextList[0]?.id ?? null);
    }
    onAfterDelete?.(deletedId);
    rbToast.success(t('common.config.toast.onConditionDelete'));
  };

  const handleCopy = async (condition: T) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(condition));
      rbToast.success(t('common.config.sidebar.context.onCopy'));
    } catch {
      rbToast.error(copyErrorMessage);
    }
  };

  const handlePaste = async (targetCondition: T) => {
    try {
      const copied = await navigator.clipboard.readText();
      if (!copied) {
        return;
      }
      const parsedJson: unknown = JSON.parse(copied);
      const nextCondition = parseCondition
        ? parseCondition(parsedJson, targetCondition)
        : typeof parsedJson === 'object' && parsedJson !== null && !Array.isArray(parsedJson)
          ? (parsedJson as T)
          : null;
      if (!nextCondition) {
        rbToast.error(t('common.config.sidebar.context.onPasteFailure'));
        return;
      }
      const pasted: T = { ...nextCondition, id: targetCondition.id };
      setConditions((prev) =>
        prev.map((condition) => (condition.id === targetCondition.id ? pasted : condition))
      );
      rbToast.success(t('common.config.sidebar.context.onPaste'));
    } catch {
      rbToast.error(t('common.config.sidebar.context.onPasteFailure'));
    }
  };

  const mergedLabels: Partial<ConfigConditionSidebarLabels> = {
    ...(showCommonTab
      ? {
          commonTab: t('common.config.sidebar.tab.common.label'),
        }
      : {}),
    ...labels,
  };

  return (
    <ConfigConditionSidebar
      conditions={conditions}
      selectedId={selectedConditionId}
      onSelect={(condition) => {
        if (condition) {
          setSelectedConditionId(condition.id);
        } else if (showCommonTab) {
          setSelectedConditionId(null);
        }
      }}
      onAppend={handleAppend}
      onReorder={(nextConditions) => setConditions(nextConditions)}
      onDelete={handleDelete}
      onCopy={handleCopy}
      onPaste={handlePaste}
      extraMenuItems={extraMenuItems}
      renderLabel={renderLabel}
      showCommonTab={showCommonTab}
      labels={mergedLabels}
    />
  );
}
