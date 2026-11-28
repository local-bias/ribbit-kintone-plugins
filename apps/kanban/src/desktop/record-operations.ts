import {
  addRecord,
  deleteAllRecords,
  getAllRecords,
  updateRecord,
  updateRecordStatus,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { kanbanRecordsAtom } from './public-state';

/** レコードの楽観的更新（API完了前にUIを即時反映） */
export function optimisticUpdateRecord(
  taskId: string,
  updates: Record<string, { value: unknown }>
): void {
  const records = store.get(kanbanRecordsAtom);
  const newRecords = records.map((r) => {
    const recordId = (r.$id as { value: string })?.value;
    if (recordId === taskId) {
      const updated = { ...r };
      for (const [key, field] of Object.entries(updates)) {
        (updated as Record<string, unknown>)[key] = field;
      }
      return updated;
    }
    return r;
  });
  store.set(kanbanRecordsAtom, newRecords);
}

/** 現在のレコードスナップショットを取得 */
export function getRecordsSnapshot() {
  return store.get(kanbanRecordsAtom);
}

/** スナップショットからレコード状態を復元 */
export function restoreRecordsSnapshot(snapshot: ReturnType<typeof getRecordsSnapshot>): void {
  store.set(kanbanRecordsAtom, snapshot);
}

/**
 * プロセス管理のステータスをアクション経由で更新する。
 *
 * 作業者が自動で切り替わることがあるため、楽観的更新は行わず、
 * 呼び出し側でレコードを再取得する。
 */
export async function updateCardProcessStatus(params: {
  appId: number;
  taskId: string;
  action: string;
  guestSpaceId?: string | number;
}): Promise<void> {
  const { appId, taskId, action, guestSpaceId } = params;

  await updateRecordStatus({
    app: appId,
    id: Number(taskId),
    action,
    guestSpaceId,
  });
}

/** 新規カードを追加する */
export async function addNewCard(params: {
  appId: number;
  record: Record<string, { value: unknown }>;
  guestSpaceId?: string | number;
}): Promise<{ id: string }> {
  const { appId, record, guestSpaceId } = params;

  const result = await addRecord({
    app: appId,
    record,
    guestSpaceId,
  });

  return { id: result.id };
}

/** カードを削除する */
export async function deleteCard(params: {
  appId: number;
  taskId: string;
  guestSpaceId?: string | number;
}): Promise<void> {
  const { appId, taskId, guestSpaceId } = params;

  // 楽観的にUIから削除
  const records = store.get(kanbanRecordsAtom);
  store.set(
    kanbanRecordsAtom,
    records.filter((r) => (r.$id as { value: string })?.value !== taskId)
  );

  await deleteAllRecords({
    app: appId,
    ids: [Number(taskId)],
    guestSpaceId,
  });
}

/** カードを複製する（元レコードのフィールド値をコピーして新規作成） */
export async function duplicateCard(params: {
  appId: number;
  record: Record<string, { value: unknown }>;
  guestSpaceId?: string | number;
}): Promise<void> {
  const { appId, record: sourceRecord, guestSpaceId } = params;

  // システムフィールドを除外してコピー
  const systemFields = new Set([
    '$id',
    '$revision',
    'レコード番号',
    '更新者',
    '作成者',
    '更新日時',
    '作成日時',
    'ステータス',
    '作業者',
    'カテゴリー',
  ]);

  const newRecord: Record<string, { value: unknown }> = {};
  for (const [key, field] of Object.entries(sourceRecord)) {
    if (!systemFields.has(key) && field?.value !== undefined) {
      newRecord[key] = { value: field.value };
    }
  }

  await addRecord({
    app: appId,
    record: newRecord,
    guestSpaceId,
  });
}

/** カードの複数フィールドを一括更新する（2階層D&D用） */
export async function updateCardFields(params: {
  appId: number;
  taskId: string;
  updates: Record<string, { value: unknown }>;
  guestSpaceId?: string | number;
}): Promise<void> {
  const { appId, taskId, updates, guestSpaceId } = params;

  optimisticUpdateRecord(taskId, updates);

  await updateRecord({
    app: appId,
    id: Number(taskId),
    record: updates,
    guestSpaceId,
  });
}

/** レコード一覧をリフレッシュする */
export async function refreshRecords(params: {
  appId: number;
  fields: string[];
  query?: string;
  guestSpaceId?: string | number;
}): Promise<void> {
  const { appId, fields, query, guestSpaceId } = params;

  const records = await getAllRecords({
    app: appId,
    query,
    fields: ['$id', ...fields],
    guestSpaceId,
    debug: false,
  });

  store.set(kanbanRecordsAtom, records);
}

/** 単一レコードを再取得して kanbanRecordsAtom 内の該当レコードを更新する */
export async function refreshSingleRecord(params: {
  appId: number;
  taskId: string;
  fields: string[];
  guestSpaceId?: string | number;
}): Promise<void> {
  const { appId, taskId, fields, guestSpaceId } = params;

  const response = await getAllRecords({
    app: appId,
    fields: ['$id', ...fields],
    query: `$id = "${taskId}"`,
    guestSpaceId,
    debug: false,
  });

  if (response.length === 0) {
    // レコードが削除された場合は一覧から除外
    const records = store.get(kanbanRecordsAtom);
    store.set(
      kanbanRecordsAtom,
      records.filter((r) => (r.$id as { value: string })?.value !== taskId)
    );
    return;
  }

  const updatedRecord = response[0]!;
  const records = store.get(kanbanRecordsAtom);
  const newRecords = records.map((r) => {
    const recordId = (r.$id as { value: string })?.value;
    return recordId === taskId ? updatedRecord : r;
  });
  store.set(kanbanRecordsAtom, newRecords);
}
