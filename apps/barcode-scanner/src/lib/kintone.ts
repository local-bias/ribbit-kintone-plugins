import {
  getCurrentRecord,
  getFormFields,
  getRecords,
  type kintoneAPI,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import { GUEST_SPACE_ID } from './global';
import { t } from './i18n';
import type { FieldInfo, FieldUpdate } from './scan-plan';

export const isMobileEvent = (eventType: string): boolean => eventType.startsWith('mobile.');

const formFieldsCache = new Map<string, Promise<Record<string, kintoneAPI.FieldProperty>>>();

/**
 * アプリのフォームのフィールド定義を取得する（アプリ単位で画面内キャッシュ）。
 */
const getFieldProperties = (app: string) => {
  const cached = formFieldsCache.get(app);
  if (cached) {
    return cached;
  }
  const promise = getFormFields({ app, guestSpaceId: GUEST_SPACE_ID })
    .then((res) => res.properties as Record<string, kintoneAPI.FieldProperty>)
    .catch((error) => {
      formFieldsCache.delete(app);
      throw error;
    });
  formFieldsCache.set(app, promise);
  return promise;
};

/**
 * フィールドの種類と、ルックアップのキーかどうかをまとめる。
 */
export const getFieldInfos = async (app: string): Promise<Record<string, FieldInfo>> => {
  const properties = await getFieldProperties(app);
  const infos: Record<string, FieldInfo> = {};
  for (const [code, property] of Object.entries(properties)) {
    infos[code] = { type: property.type, lookup: 'lookup' in property && Boolean(property.lookup) };
  }
  return infos;
};

/**
 * 作成・編集画面の入力中のレコードに値を入れる。PC とモバイルの両方に対応する。
 */
export const applyFieldUpdates = (eventType: string, updates: FieldUpdate[]): void => {
  if (updates.length === 0) {
    return;
  }
  const mobile = isMobileEvent(eventType);
  const current = mobile ? kintone.mobile.app.record.get() : getCurrentRecord();
  const record = current?.record as
    | Record<string, { value: unknown; lookup?: boolean }>
    | undefined;
  if (!record) {
    throw new Error(t('desktop.input.noRecord'));
  }
  for (const update of updates) {
    const field = record[update.fieldCode];
    if (!field) {
      continue;
    }
    field.value = update.value;
    if (update.lookup) {
      field.lookup = true;
    }
  }
  if (mobile) {
    kintone.mobile.app.record.set({ record } as Parameters<
      typeof kintone.mobile.app.record.set
    >[0]);
  } else {
    setCurrentRecord({ record: record as kintoneAPI.RecordData });
  }
};

/** 一覧で見せる件数（これより多いときは件数だけ伝える） */
export const SEARCH_LIMIT = 20;

export type SearchHit = { id: string; label: string };

/**
 * クエリに一致するレコードを最大 SEARCH_LIMIT 件取得し、totalCount で全件数も取得する。
 */
export const searchRecords = async (params: {
  app: string;
  query: string;
}): Promise<{ hits: SearchHit[]; total: number }> => {
  const res = await getRecords({
    app: params.app,
    query: `${params.query} order by $id desc limit ${SEARCH_LIMIT}`,
    fields: ['$id'],
    totalCount: true,
    guestSpaceId: GUEST_SPACE_ID,
  });
  const hits = res.records.map((record) => {
    const id = String(record.$id?.value ?? '');
    return { id, label: id };
  });
  return { hits, total: Number(res.totalCount ?? hits.length) };
};
