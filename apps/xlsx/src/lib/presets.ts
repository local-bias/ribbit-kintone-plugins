import type { PluginCondition } from '@/schema/plugin-config';

/**
 * 現在の一覧に適用される全ての設定を、設定順（サイドバーの並び順）で返します。
 */
export function getMatchingConditions(
  conditions: readonly PluginCondition[],
  viewId: string
): PluginCondition[] {
  return conditions.filter((condition) => {
    if (!condition.targetViewsEnabled) {
      return true;
    }
    return Array.isArray(condition.targetViews) && condition.targetViews.includes(viewId);
  });
}

/**
 * プリセットの表示名を解決します。
 * 優先順位: label > fileNameTemplate > sheetName > fallback（既定: 設定N）
 */
export function resolvePresetLabel(
  condition: PluginCondition,
  index: number,
  fallback = `設定${index + 1}`
): string {
  const trimmedLabel = (condition.label ?? '').trim();
  if (trimmedLabel) {
    return trimmedLabel;
  }
  const trimmedFileName = (condition.fileNameTemplate ?? '').trim();
  if (trimmedFileName) {
    return trimmedFileName;
  }
  const trimmedSheetName = (condition.sheetName ?? '').trim();
  if (trimmedSheetName) {
    return trimmedSheetName;
  }
  return fallback;
}

/**
 * 単一ボタン表示時にテキストを表示するかどうかを返します。
 * 明示的にプリセット名が入力されている場合のみテキストラベルを表示し、
 * 未入力の場合は従来のアイコンのみのコンパクト表示を維持します。
 */
export function resolveSingleButtonLabel(condition: PluginCondition): string | null {
  const trimmedLabel = (condition.label ?? '').trim();
  return trimmedLabel || null;
}
