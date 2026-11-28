import {
  getAppId,
  getFieldValueAsString,
  getFormFields,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { isDev } from './global';

const IGNORE_FIELDS: kintoneAPI.FieldPropertyType[] = ['GROUP', 'REFERENCE_TABLE'];

export const getAppFields = async (
  options?: Partial<{ targetApp: string | number; preview: boolean; guestSpaceId?: string }>
) => {
  const { targetApp, preview = false, guestSpaceId } = options || {};

  const app = targetApp || getAppId();

  if (!app) {
    throw new Error('アプリのフィールド情報が取得できませんでした');
  }

  const { properties } = await getFormFields({ app, guestSpaceId, preview, debug: isDev });

  return properties;
};

export const withoutIgnoredFields = (
  fields: kintoneAPI.FieldProperties
): kintoneAPI.FieldProperties => {
  const filtered = Object.entries(fields).filter(
    ([, value]) => !IGNORE_FIELDS.includes(value.type)
  );

  return filtered.reduce<kintoneAPI.FieldProperties>(
    (acc, [key, value]) => ({ ...acc, [key]: value }),
    {}
  );
};

export const getFieldsWithoutIgnores = async (
  options?: Partial<{ targetApp: string | number; preview: boolean; guestSpaceId?: string }>
): Promise<kintoneAPI.FieldProperties> => {
  const fields = await getAppFields(options);
  return withoutIgnoredFields(fields);
};

export const getQuickSearchString = (record: kintoneAPI.RecordData): string => {
  const separator = '_';

  const values = Object.values(record).map((field) => getFieldValueAsString(field, { separator }));

  return values.join(separator);
};

/**
 * フィールドの設定情報から、設定した並び順でソートしたオプションを返却します
 * @param options フィールドの設定情報
 * @returns ソート済みのオプション
 */
export const getSortedOptions = (
  options:
    | kintoneAPI.property.MultiSelect['options']
    | kintoneAPI.property.RadioButton['options']
    | kintoneAPI.property.CheckBox['options']
    | kintoneAPI.property.Dropdown['options']
) => {
  return (Object.values(options) as { index: string; label: string }[]).sort((a, b) => {
    const aIndex = Number(a.index);
    const bIndex = Number(b.index);

    if (Number.isNaN(aIndex) || Number.isNaN(bIndex)) {
      return 0;
    }
    return aIndex - bIndex;
  });
};

/**
 * レコードのレコード番号(`$id`)を文字列として取得します。
 *
 * `kintoneAPI.RecordData`はインデックスシグネチャによる型のため`$id`が`undefined`に
 * なりうる型付けですが、kintoneのレコード取得APIは常に`$id`を返します。
 * 取得できなかった場合は空文字を返し、レコードIDの比較では一致しないものとして扱われます。
 */
export const getRecordId = (record: kintoneAPI.RecordData): string =>
  (record.$id?.value as string | undefined) ?? '';

/** フォームレイアウト内のサブテーブル */
export type AppFormLayoutSubtable = {
  type: 'SUBTABLE';
  code: string;
  fields: kintoneAPI.layout.InSubtable[];
};

/** フォームレイアウト内のグループ */
export type AppFormLayoutGroup = {
  type: 'GROUP';
  code: string;
  layout: kintoneAPI.layout.Row[];
};

/**
 * アプリのフォームレイアウト。
 *
 * `kintoneAPI.Layout` と `kintoneAPI.layout.Group` は
 * `@konomi-app/kintone-utilities` v6 の型定義生成の不具合により
 * `type Layout = Layout;` という自己参照になっていて解決できず、暗黙の`any`になります。
 * (`skipLibCheck: true`のため型定義側のエラーは表面化せず、利用側で
 * 「パラメータが暗黙的に any」として現れます)
 *
 * そのため、解決可能な`kintoneAPI.layout.Row` / `kintoneAPI.layout.InSubtable`を
 * 使ってアプリ側で同等の構造を組み立てています。
 * 上流が修正されたら`kintoneAPI.Layout`へ戻してください。
 */
export type AppFormLayout = (kintoneAPI.layout.Row | AppFormLayoutSubtable | AppFormLayoutGroup)[];

/**
 * フィールドが存在しない場合に空文字を返す`getFieldValueAsString`。
 *
 * `kintoneAPI.RecordData`はインデックスシグネチャによる型のため、
 * フィールドコードでのアクセスは`undefined`になりうります。
 */
export const getFieldValueAsStringSafely = (field: kintoneAPI.Field | undefined): string =>
  field ? getFieldValueAsString(field) : '';

/**
 * ルックアップフィールドのフィールド情報。
 *
 * `kintoneAPI.property.Lookup`も[[AppFormLayout]]と同じく
 * `@konomi-app/kintone-utilities` v6の型定義生成の不具合で
 * `type Lookup = Lookup;`という自己参照になっており、暗黙の`any`になります。
 * 上流が修正されたら`kintoneAPI.property.Lookup`へ戻してください。
 */
export type LookupProperty = {
  type: 'NUMBER' | 'SINGLE_LINE_TEXT';
  code: string;
  label: string;
  noLabel: boolean;
  required: boolean;
  lookup: {
    relatedApp: { app: string; code: string };
    relatedKeyField: string;
    fieldMappings: { field: string; relatedField: string }[];
    lookupPickerFields: string[];
    filterCond: string;
    sort: string;
  };
};
