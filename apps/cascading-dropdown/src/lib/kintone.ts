import { getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { sortOptions } from './cascade';
import { GUEST_SPACE_ID } from './global';

export const isMobileEvent = (eventType: string): boolean => eventType.startsWith('mobile.');

export type FieldMeta = { label: string; options: string[] };

let cache: { app: string; fields: Record<string, FieldMeta> } | null = null;

/**
 * 選択肢の並び順とフィールド名を取得する（アプリごとに画面内でキャッシュ）。
 */
export const loadFieldMeta = async (app: string): Promise<Record<string, FieldMeta>> => {
  if (cache?.app === app) {
    return cache.fields;
  }
  const { properties } = await getFormFields({ app, guestSpaceId: GUEST_SPACE_ID });
  const fields: Record<string, FieldMeta> = {};
  for (const [code, property] of Object.entries(properties)) {
    const options =
      'options' in property
        ? sortOptions(property.options as Record<string, { label: string; index: string }>)
        : [];
    fields[code] = { label: property.label, options };
  }
  cache = { app, fields };
  return fields;
};

/** 読み込み済みのフィールド情報（対象アプリが未取得なら null） */
export const getLoadedFieldMeta = (app: string): Record<string, FieldMeta> | null =>
  cache?.app === app ? cache.fields : null;

export type RecordLike = Record<
  string,
  { value?: unknown; error?: string | null; disabled?: boolean } | undefined
>;

export const readRecord = (mobile: boolean): RecordLike | null => {
  try {
    const current = mobile ? kintone.mobile.app.record.get() : kintone.app.record.get();
    return (current?.record as RecordLike | undefined) ?? null;
  } catch {
    return null;
  }
};

export const writeRecord = (mobile: boolean, record: RecordLike): boolean => {
  try {
    const payload = { record } as unknown as Parameters<typeof kintone.app.record.set>[0];
    if (mobile) {
      kintone.mobile.app.record.set(payload as Parameters<typeof kintone.mobile.app.record.set>[0]);
    } else {
      kintone.app.record.set(payload);
    }
    return true;
  } catch (error) {
    console.warn('[cascading-dropdown] レコードへの反映に失敗しました', error);
    return false;
  }
};

export const setFieldShown = (mobile: boolean, fieldCode: string, shown: boolean): void => {
  try {
    if (mobile) {
      kintone.mobile.app.record.setFieldShown(fieldCode, shown);
    } else {
      kintone.app.record.setFieldShown(fieldCode, shown);
    }
  } catch {
    // 表示を切り替えられないフィールドは元のまま
  }
};

export const getSpaceElement = (mobile: boolean, spaceId: string): HTMLElement | null => {
  try {
    return mobile
      ? kintone.mobile.app.record.getSpaceElement(spaceId)
      : kintone.app.record.getSpaceElement(spaceId);
  } catch {
    return null;
  }
};

/** レコードの選択系フィールドの値を文字列にまとめる */
export const toValueMap = (record: RecordLike, codes: string[]): Record<string, string> => {
  const values: Record<string, string> = {};
  for (const code of codes) {
    const value = record[code]?.value;
    values[code] = typeof value === 'string' ? value : '';
  }
  return values;
};

export type { kintoneAPI };
