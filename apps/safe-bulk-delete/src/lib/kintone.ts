import {
  deleteAllRecords,
  getAllRecords,
  getFormFields,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import type { BackupFieldMeta, BackupRecord } from './backup';
import { GUEST_SPACE_ID, isDev } from './global';

/** kintone の一括削除 API が 1 リクエストで扱う件数 */
export const DELETE_CHUNK_SIZE = 100;

export type DeleteTarget = {
  records: BackupRecord[];
  fields: BackupFieldMeta[];
  recordNumberCode: string | null;
};

/**
 * 一覧の絞り込み条件に一致するレコードを、バックアップに使えるよう全フィールドで取得する。
 * 並び順や件数制限（order by / limit）は使わず、条件だけで全件を対象にする。
 */
export const fetchDeleteTarget = async (params: {
  app: number | string;
  condition: string;
}): Promise<DeleteTarget> => {
  const [{ properties }, records] = await Promise.all([
    getFormFields({ app: params.app, guestSpaceId: GUEST_SPACE_ID, debug: isDev }),
    getAllRecords<kintoneAPI.RecordData>({
      app: params.app,
      query: params.condition,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    }),
  ]);

  const fields: BackupFieldMeta[] = Object.values(properties).map((property) => ({
    code: property.code,
    label: property.label,
    type: property.type,
  }));
  const recordNumberCode = fields.find((field) => field.type === 'RECORD_NUMBER')?.code ?? null;

  return { records: records as BackupRecord[], fields, recordNumberCode };
};

/**
 * 確認画面で確定した ID のレコードだけを削除する。
 * 削除済み件数（概算）を onProgress で通知する。
 */
export const deleteRecordsByIds = async (params: {
  app: number | string;
  ids: number[];
  onProgress?: (deleted: number) => void;
}): Promise<void> => {
  await deleteAllRecords({
    app: params.app,
    ids: params.ids,
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
    onProgress: ({ done }) => {
      params.onProgress?.(Math.min(done * DELETE_CHUNK_SIZE, params.ids.length));
    },
  });
};
