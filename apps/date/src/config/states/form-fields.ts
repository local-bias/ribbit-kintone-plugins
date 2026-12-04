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
 * 最新のフォーム定義に基づき、各条件の `targetSubtableCode` を同期します。
 * - サブテーブル内に存在する対象フィールド: 親サブテーブルコードを設定
 * - トップレベルに存在する対象フィールド: 空文字 `''` を設定
 * - フォームに見つからない対象フィールド: 既存の `targetSubtableCode` を維持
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
    if (!condition.targetFieldCode) {
      if (condition.targetSubtableCode === '') {
        return condition;
      }
      changed = true;
      return { ...condition, targetSubtableCode: '' };
    }

    const mappedSubtableCode = subtableMap.get(condition.targetFieldCode);
    if (mappedSubtableCode !== undefined) {
      if (condition.targetSubtableCode === mappedSubtableCode) {
        return condition;
      }
      changed = true;
      return { ...condition, targetSubtableCode: mappedSubtableCode };
    }

    if (topLevelCodes.has(condition.targetFieldCode)) {
      if (condition.targetSubtableCode === '') {
        return condition;
      }
      changed = true;
      return { ...condition, targetSubtableCode: '' };
    }

    return condition;
  });

  return changed ? nextConditions : conditions;
};
