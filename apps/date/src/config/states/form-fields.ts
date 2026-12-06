import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';
import type { PluginCondition } from '@/schema/plugin-config';

export const currentAppFormFieldsAtom = atom((get) => {
  return get(
    appFormFieldsAtom({
      app: get(currentAppIdAtom),
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

/**
 * サブテーブル内フィールドコード → 親サブテーブルコードの対応マップを生成します。
 */
export const buildFieldSubtableCodeMap = (
  fields: kintoneAPI.FieldProperty[]
): Map<string, string> => {
  const map = new Map<string, string>();
  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      for (const innerField of Object.values(field.fields)) {
        map.set(innerField.code, field.code);
      }
    }
  }
  return map;
};

/**
 * 最新のフォーム定義に基づき、各条件の `targetSubtableCode` および
 * 各計算の適用条件 `matchConditions[].subtableCode` を同期します。
 * - サブテーブル内に存在するフィールド: 親サブテーブルコードを設定
 * - トップレベルに存在するフィールド: 対象は空文字 `''`、適用条件は `undefined` を設定
 * - フォームに見つからないフィールド: 既存のサブテーブルコードを維持
 */
export const syncConditionsSubtableCode = (
  conditions: PluginCondition[],
  fields: kintoneAPI.FieldProperty[]
): PluginCondition[] => {
  const subtableMap = buildFieldSubtableCodeMap(fields);
  const topLevelCodes = new Set(
    fields.filter((field) => field.type !== 'SUBTABLE').map((field) => field.code)
  );

  let changed = false;
  const nextConditions = conditions.map((condition) => {
    let nextTargetSubtableCode = condition.targetSubtableCode;
    if (!condition.targetFieldCode) {
      nextTargetSubtableCode = '';
    } else {
      const mappedSubtableCode = subtableMap.get(condition.targetFieldCode);
      if (mappedSubtableCode !== undefined) {
        nextTargetSubtableCode = mappedSubtableCode;
      } else if (topLevelCodes.has(condition.targetFieldCode)) {
        nextTargetSubtableCode = '';
      }
    }

    let calculationsChanged = false;
    const nextCalculations = condition.calculations.map((calculation) => {
      let matchConditionsChanged = false;
      const nextMatchConditions = calculation.matchConditions.map((matchCondition) => {
        if (!matchCondition.fieldCode) {
          if (matchCondition.subtableCode === undefined) {
            return matchCondition;
          }
          matchConditionsChanged = true;
          return { ...matchCondition, subtableCode: undefined };
        }
        const mapped = subtableMap.get(matchCondition.fieldCode);
        if (mapped !== undefined) {
          if (matchCondition.subtableCode === mapped) {
            return matchCondition;
          }
          matchConditionsChanged = true;
          return { ...matchCondition, subtableCode: mapped };
        }
        if (topLevelCodes.has(matchCondition.fieldCode)) {
          if (matchCondition.subtableCode === undefined) {
            return matchCondition;
          }
          matchConditionsChanged = true;
          return { ...matchCondition, subtableCode: undefined };
        }
        return matchCondition;
      });

      if (!matchConditionsChanged) {
        return calculation;
      }
      calculationsChanged = true;
      return { ...calculation, matchConditions: nextMatchConditions };
    });

    if (nextTargetSubtableCode === condition.targetSubtableCode && !calculationsChanged) {
      return condition;
    }

    changed = true;
    return {
      ...condition,
      targetSubtableCode: nextTargetSubtableCode,
      calculations: calculationsChanged ? nextCalculations : condition.calculations,
    };
  });

  return changed ? nextConditions : conditions;
};
