import type { kintoneAPI } from '@konomi-app/kintone-utilities';

/** 必須チェックの対象にしないフィールドタイプ(入力欄を持たない、または自動で値が入るもの) */
const UNCHECKED_FIELD_TYPES = new Set<string>([
  'CALC',
  'CATEGORY',
  'CREATED_TIME',
  'CREATOR',
  'GROUP',
  'MODIFIER',
  'RECORD_NUMBER',
  'STATUS',
  'STATUS_ASSIGNEE',
  'SUBTABLE',
  'UPDATED_TIME',
]);

type RequiredFieldProperty = kintoneAPI.FieldProperty & { required?: boolean };

/**
 * フィールドの実値が未入力かどうかを判定します
 *
 * kintoneの型定義では文字列となるフィールドでも、他のカスタマイズから数値などが
 * 代入されることがあります。保存イベントではその値がそのまま渡されるため、
 * 型定義を信用して文字列メソッドを呼ばず、実行時の型に応じて判定します。
 */
const isFieldValueEmpty = (field: kintoneAPI.RecordData[string]): boolean => {
  const value: unknown = field.value;
  if (typeof value === 'string') {
    return value.trim() === '';
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return value === null || value === undefined;
};

/**
 * アプリのフィールド情報から、必須チェックの対象となるフィールドコードを返します
 *
 * サブテーブル内や自動で値が入るフィールドは対象外とします。
 */
export const getRequiredFieldCodes = (fields: kintoneAPI.FieldProperty[]): string[] =>
  fields
    .filter((field): field is RequiredFieldProperty => {
      if (UNCHECKED_FIELD_TYPES.has(field.type)) {
        return false;
      }
      return (field as RequiredFieldProperty).required === true;
    })
    .map((field) => field.code);

/**
 * 未入力の必須フィールドのフィールドコードを返します
 *
 * kintoneは非表示のフィールドも必須チェックの対象にするため、
 * 「見えないフィールドが原因で保存できない」状態を検出するために使用します。
 *
 * サブテーブル内のフィールドは行ごとの判定が必要なため、対象外としています。
 *
 * @param params.fields アプリのフィールド情報
 * @param params.record 判定対象のレコード
 * @returns 未入力の必須フィールドのフィールドコード
 */
export const findMissingRequiredFieldCodes = (params: {
  fields: kintoneAPI.FieldProperty[];
  record: kintoneAPI.RecordData | null;
}): string[] => {
  const { fields, record } = params;
  if (!record) {
    return [];
  }

  return getRequiredFieldCodes(fields).filter((code) => {
    const field = record[code];
    if (!field) {
      return false;
    }
    return isFieldValueEmpty(field);
  });
};
