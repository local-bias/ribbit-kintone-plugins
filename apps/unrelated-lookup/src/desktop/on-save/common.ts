import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import { currentAppPropertiesAtom } from '../states';

/** dts-genの型情報に`error`プロパティが存在しないため、エラー設定用に拡張した型 */
type FieldWithError = kintoneAPI.Field & { error?: string | null };

type ErrorTarget = {
  /** エラーを表示するフィールド。設定とレコードが不整合な場合は`null` */
  field: FieldWithError | null;
  /** ユーザーに提示するフィールドの表示名 */
  fieldName: string;
};

/**
 * エラーの表示先となるフィールドと、その表示名を取得します。
 *
 * 設定とレコードの不整合や、フィールド情報の取得失敗によって
 * エラーの内容自体がユーザーに伝わらなくなることを防ぐため、この関数は例外を投げません。
 */
const getErrorTarget = async (params: {
  condition: PluginCondition;
  event: kintoneAPI.js.Event;
  rowIndex?: number;
}): Promise<ErrorTarget> => {
  const { condition, event, rowIndex } = params;

  let appProperties: kintoneAPI.FieldProperties = {};
  try {
    appProperties = await store.get(currentAppPropertiesAtom);
  } catch (error) {
    console.error(`[${PLUGIN_NAME}] エラー表示先のフィールド情報の取得に失敗しました`, { error });
  }

  if (condition.type === 'single') {
    const property = Object.values(appProperties).find(
      (property) => property.code === condition.dstField
    );
    return {
      field: (event.record[condition.dstField] as FieldWithError | undefined) ?? null,
      fieldName: property?.label ?? condition.dstField,
    };
  }

  const subtable = event.record[condition.dstSubtableFieldCode] as
    | kintoneAPI.field.Subtable
    | undefined;
  const subtableProperty = Object.values(appProperties).find(
    (property) => property.code === condition.dstSubtableFieldCode
  ) as kintoneAPI.property.Subtable | undefined;

  const row = rowIndex === undefined ? undefined : subtable?.value[rowIndex];
  const property = Object.values(subtableProperty?.fields ?? {}).find(
    (property) => property.code === condition.dstInsubtableFieldCode
  );

  return {
    field: (row?.value[condition.dstInsubtableFieldCode] as FieldWithError | undefined) ?? null,
    fieldName: property?.label ?? condition.dstInsubtableFieldCode,
  };
};

/**
 * 発生したエラーから、ユーザーに提示するメッセージを取得します。
 * メッセージを特定できない場合は`null`を返します。
 */
const getErrorMessage = (error: unknown): string | null => {
  if (typeof error === 'string') {
    return error;
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (
    !!error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return null;
};

/**
 * 保存時ルックアップで発生したエラーを、フィールドと保存イベントに反映します。
 *
 * フィールドを特定できない場合でも保存が理由不明のまま失敗しないよう、
 * `event.error`には必ず原因を設定します。
 */
export const applyError = async (params: {
  condition: PluginCondition;
  event: kintoneAPI.js.Event;
  error: unknown;
  rowIndex?: number;
}): Promise<void> => {
  const { condition, event, error, rowIndex } = params;

  const { field, fieldName } = await getErrorTarget({ condition, event, rowIndex });
  const message = getErrorMessage(error);

  if (field) {
    field.error = message ?? t('desktop.fieldError.unknownError');
  }

  event.error = message
    ? t('desktop.eventError.lookupFailed', fieldName, message)
    : t('desktop.eventError.lookupFailedUnknown', fieldName);
};
