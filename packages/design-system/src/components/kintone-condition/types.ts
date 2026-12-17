export type {
  ConditionType,
  DateConditionType,
  DatePreset,
  DateRelativeUnit,
  DateValueCondition,
  DateValueType,
  FieldCondition,
  FieldConditionValue,
  GeneralValueCondition,
  GeneralValueConditionType,
  NoValueCondition,
  NoValueConditionType,
  SelectConditionType,
  SelectValueCondition,
} from '@repo/utils/kintone-condition';
export {
  changeConditionType,
  isDateValueCondition,
  isGeneralValueCondition,
  isNoValueCondition,
  isSelectValueCondition,
} from '@repo/utils/kintone-condition';

/**
 * `kintoneAPI.FieldProperty` と構造互換の最小フィールド型。
 * `SUBTABLE` の `fields` および選択系フィールドの `options` をそのまま受け取れる。
 */
export interface KintoneConditionFieldLike {
  code: string;
  type: string;
  label?: string;
  options?: Record<string, { label: string; index: string }>;
  fields?: Record<string, KintoneConditionFieldLike>;
}

/** ユーザー・組織・グループ選択肢として渡すエンティティ情報 */
export interface KintoneEntityOption {
  code: string;
  name: string;
}
