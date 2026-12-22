import {
  getAllRecords,
  getAppStatus,
  getFormFields,
  type kintoneAPI,
  updateAllRecordStatuses,
} from '@konomi-app/kintone-utilities';
import { GUEST_SPACE_ID, isDev } from './global';
import type { StatusActionLike, StatusStateLike } from './status-action';

/** kintone のステータス一括更新 API が 1 リクエストで扱う件数 */
export const STATUS_CHUNK_SIZE = 100;

export type StatusMeta = {
  enabled: boolean;
  states: Record<string, StatusStateLike>;
  actions: StatusActionLike[];
  statusFieldCode: string | null;
  assigneeFieldCode: string | null;
  recordNumberFieldCode: string | null;
};

/**
 * アプリのプロセス管理の設定と、ステータス・作業者・レコード番号のフィールドコードを取得する。
 */
export const fetchStatusMeta = async (params: {
  app: number | string;
  preview?: boolean;
}): Promise<StatusMeta> => {
  const [status, { properties }] = await Promise.all([
    getAppStatus({
      app: params.app,
      // アクション名はログインユーザーの言語で指定する必要があるため、表示もその言語に揃える
      lang: 'user',
      preview: params.preview,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    }),
    getFormFields({
      app: params.app,
      preview: params.preview,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    }),
  ]);
  const fields = Object.values(properties);
  return {
    enabled: status.enable,
    states: (status.states ?? {}) as Record<string, StatusStateLike>,
    actions: (status.actions ?? []).map((action) => ({
      name: action.name,
      from: action.from,
      to: action.to,
      filterCond: action.filterCond ?? '',
    })),
    statusFieldCode: fields.find((field) => field.type === 'STATUS')?.code ?? null,
    assigneeFieldCode: fields.find((field) => field.type === 'STATUS_ASSIGNEE')?.code ?? null,
    recordNumberFieldCode: fields.find((field) => field.type === 'RECORD_NUMBER')?.code ?? null,
  };
};

/**
 * クエリに一致するレコードの ID とレコード番号を全件取得する。
 */
export const fetchTargetRecords = async (params: {
  app: number | string;
  query: string;
  recordNumberFieldCode: string | null;
}): Promise<Array<Record<string, { value?: unknown } | undefined>>> => {
  const fields = ['$id'];
  if (params.recordNumberFieldCode) {
    fields.push(params.recordNumberFieldCode);
  }
  const records = await getAllRecords<kintoneAPI.RecordData>({
    app: params.app,
    query: params.query,
    fields,
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
  });
  return records as Array<Record<string, { value?: unknown } | undefined>>;
};

/**
 * 確認画面で確定した ID のレコードにアクションを実行する。
 * 処理済み件数（概算）を onProgress で通知する。
 */
export const executeStatusAction = async (params: {
  app: number | string;
  ids: number[];
  actionName: string;
  assignee?: string;
  onProgress?: (done: number) => void;
}): Promise<void> => {
  const assignee = params.assignee?.trim();
  await updateAllRecordStatuses({
    app: params.app,
    records: params.ids.map((id) => ({
      id,
      action: params.actionName,
      ...(assignee ? { assignee } : {}),
    })),
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
    onProgress: ({ done }) => {
      params.onProgress?.(Math.min(done * STATUS_CHUNK_SIZE, params.ids.length));
    },
  });
};
