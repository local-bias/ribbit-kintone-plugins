import { getTooltipContentHtml } from '@/lib/tooltip-content';
import { TARGET_EVENT_OPTIONS } from '@/lib/tooltip-presets';
import type { PluginCondition, TargetEvent } from '@/schema/plugin-config';

export type ConditionWarningCode =
  | 'missing-field'
  | 'duplicate-field'
  | 'no-target-events'
  | 'empty-content';

export type ConditionWarning = {
  code: ConditionWarningCode;
  message: string;
};

const IMG_TAG_PATTERN = /<img\b[^>]*src\s*=/i;

export function isTooltipContentEmpty(html: string): boolean {
  if (!html?.trim()) {
    return true;
  }
  if (IMG_TAG_PATTERN.test(html)) {
    return false;
  }
  const plainText = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return plainText.length === 0;
}

/**
 * 指定された条件に対する設定上の警告一覧を算出します。
 *
 * @param condition 判定対象の条件
 * @param allConditions 全条件一覧（重複検出用）
 * @param availableFieldCodes アプリに存在するフィールドコードの集合（読み込み前は `null`）
 */
export function getConditionWarnings(
  condition: PluginCondition,
  allConditions: readonly PluginCondition[],
  availableFieldCodes: ReadonlySet<string> | null
): ConditionWarning[] {
  const warnings: ConditionWarning[] = [];
  const fieldCode = condition.fieldCode.trim();

  if (fieldCode && availableFieldCodes && !availableFieldCodes.has(fieldCode)) {
    warnings.push({
      code: 'missing-field',
      message: `フィールド「${fieldCode}」は現在のアプリに存在しません。フィールドが削除・変更された可能性があります。`,
    });
  }

  if (condition.targetEvents.length === 0) {
    warnings.push({
      code: 'no-target-events',
      message: '対象画面が1つも選択されていないため、どの画面にも表示されません。',
    });
  }

  if (fieldCode && isTooltipContentEmpty(getTooltipContentHtml(condition))) {
    warnings.push({
      code: 'empty-content',
      message: '表示するヒントの内容が未入力です。',
    });
  }

  if (fieldCode && condition.enabled && condition.targetEvents.length > 0) {
    const overlappedEvents = new Set<TargetEvent>();
    for (const other of allConditions) {
      if (other.id === condition.id || !other.enabled) {
        continue;
      }
      if (other.fieldCode.trim() !== fieldCode) {
        continue;
      }
      for (const event of condition.targetEvents) {
        if (other.targetEvents.includes(event)) {
          overlappedEvents.add(event);
        }
      }
    }
    if (overlappedEvents.size > 0) {
      const eventLabels = TARGET_EVENT_OPTIONS.filter((option) =>
        overlappedEvents.has(option.value)
      )
        .map((option) => option.shortLabel)
        .join('・');
      warnings.push({
        code: 'duplicate-field',
        message: `同じフィールドを対象とする有効な設定と対象画面（${eventLabels}）が重複しています。先に定義された設定のみが表示されます。`,
      });
    }
  }

  return warnings;
}
