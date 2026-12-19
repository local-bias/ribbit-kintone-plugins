import {
  downloadFile,
  getAppId,
  getCurrentRecord,
  getFormFields,
  getRecord,
  getRecordId,
  getSpaceElement,
  isMobile,
  type kintoneAPI,
  setCurrentRecord,
  updateRecord,
  uploadFile,
} from '@konomi-app/kintone-utilities';
import { GUEST_SPACE_ID } from '@/lib/global';
import { resolveOcrMediaType } from '@/lib/ocr/file-processor';

export const isMobileEventType = (eventType: string): boolean => eventType.startsWith('mobile.');

/**
 * PC・モバイルの画面種別に応じたヘッダースペース要素を取得する。
 *
 * - モバイル時は `kintone.mobile.app.getHeaderSpaceElement()` を直接返す
 *   （`@konomi-app/kintone-utilities` の `getHeaderSpace` のモバイルフォールスルー不具合を回避）
 * - PC の作成・編集画面（`app.record.create.show` / `edit.show`）では kintone 仕様上 `null` を返すため、
 *   呼び出し側でフローティング配置へフォールバックする。
 */
export const resolveHeaderSpaceElement = (eventType: string): HTMLElement | null => {
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      return kintone.mobile.app.getHeaderSpaceElement();
    }
    if (eventType.includes('.detail.')) {
      return kintone.app.record.getHeaderMenuSpaceElement();
    }
    return kintone.app.record.getHeaderMenuSpaceElement();
  } catch {
    return null;
  }
};

/**
 * PC・モバイル双方に対応してスペースフィールド要素を取得する。
 */
export const resolveSpaceElement = (eventType: string, spaceId: string): HTMLElement | null => {
  const trimmed = spaceId.trim();
  if (!trimmed) return null;
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      return kintone.mobile.app.record.getSpaceElement(trimmed);
    }
    return getSpaceElement(trimmed);
  } catch {
    return null;
  }
};

export const resolveAppId = (eventAppId?: number | string): string => {
  if (eventAppId !== undefined && eventAppId !== null && String(eventAppId).trim() !== '') {
    return String(eventAppId);
  }
  const id = getAppId();
  return id !== null ? String(id) : '';
};

export const resolveRecordId = (eventRecordId?: number | string): string => {
  if (
    eventRecordId !== undefined &&
    eventRecordId !== null &&
    String(eventRecordId).trim() !== ''
  ) {
    return String(eventRecordId);
  }
  const id = getRecordId();
  return id !== null ? String(id) : '';
};

const formFieldsCache = new Map<string, Promise<kintoneAPI.FieldProperties>>();

/**
 * アプリのフォームフィールド定義を取得する（アプリID単位でセッション内キャッシュ）。
 */
export const getAppFormFieldsCached = (appId: string): Promise<kintoneAPI.FieldProperties> => {
  const existing = formFieldsCache.get(appId);
  if (existing) return existing;
  const promise = getFormFields({ app: appId, guestSpaceId: GUEST_SPACE_ID })
    .then((res) => res.properties)
    .catch((error) => {
      formFieldsCache.delete(appId);
      throw error;
    });
  formFieldsCache.set(appId, promise);
  return promise;
};

export const readFormRecord = (eventType: string): kintoneAPI.RecordData | null => {
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      const mobileRecord = kintone.mobile.app.record.get();
      return (mobileRecord?.record as kintoneAPI.RecordData | undefined) ?? null;
    }
    const current = getCurrentRecord();
    return current?.record ?? null;
  } catch {
    return null;
  }
};

export const writeFormRecord = (eventType: string, record: kintoneAPI.RecordData): boolean => {
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      kintone.mobile.app.record.set({ record });
      return true;
    }
    setCurrentRecord({ record });
    return true;
  } catch {
    return false;
  }
};

export type RecordAttachmentItem = {
  fieldCode: string;
  fileKey: string;
  name: string;
  contentType: string;
  size: string;
};

/**
 * レコードから AI-OCR 対象となる画像・PDF 添付ファイル一覧を抽出する。
 */
export const collectOcrAttachments = (
  record: kintoneAPI.RecordData,
  preferredFieldCode?: string
): RecordAttachmentItem[] => {
  const targetCodes = preferredFieldCode?.trim()
    ? [preferredFieldCode.trim()]
    : Object.keys(record);

  const items: RecordAttachmentItem[] = [];
  for (const fieldCode of targetCodes) {
    const field = record[fieldCode];
    if (field?.type !== 'FILE' || !Array.isArray(field.value)) continue;
    for (const file of field.value) {
      if (!file?.fileKey || !file?.name) continue;
      if (!resolveOcrMediaType(file.contentType, file.name)) continue;
      items.push({
        fieldCode,
        fileKey: file.fileKey,
        name: file.name,
        contentType: file.contentType,
        size: file.size,
      });
    }
  }
  return items;
};

/**
 * kintone から添付ファイルをダウンロードする。
 * `downloadFile` が HTTP エラー時の JSON レスポンスをそのまま Blob として返す場合があるため検証する。
 */
export const downloadKintoneAttachment = async (fileKey: string): Promise<Blob> => {
  const blob = await downloadFile({ fileKey, guestSpaceId: GUEST_SPACE_ID });
  if (blob.size === 0) {
    throw new Error('Downloaded attachment is empty');
  }
  const mime = blob.type.split(';')[0]?.trim().toLowerCase() ?? '';
  if (mime === 'application/json' || mime === 'text/html') {
    const text = await blob.text();
    try {
      const parsed = JSON.parse(text) as { message?: string; code?: string };
      if (parsed && (typeof parsed.code === 'string' || typeof parsed.message === 'string')) {
        throw new Error(parsed.message ?? parsed.code ?? 'Failed to download attachment');
      }
    } catch (error) {
      if (error instanceof Error && error.message !== 'Unexpected token') {
        throw error;
      }
    }
    throw new Error('Failed to download attachment');
  }
  return blob;
};

/**
 * 作成・編集画面で反映確定した読み取り元ファイルを、保存成功後 (`submit.success`) に
 * 指定の添付ファイルフィールドへ自動添付するための保留マップ。
 * 条件 ID 単位で最新の 1 ファイルを保持するため、同一条件でやり直しても古いファイルは残らない。
 */
const pendingAutoAttachments = new Map<string, { fieldCode: string; file: File }>();

export const clearPendingAutoAttachments = (): void => {
  pendingAutoAttachments.clear();
};

export const setPendingAutoAttachment = (
  conditionId: string,
  fieldCode: string,
  file: File
): void => {
  const code = fieldCode.trim();
  if (!code) return;
  pendingAutoAttachments.set(conditionId, { fieldCode: code, file });
};

export const hasPendingAutoAttachments = (): boolean => pendingAutoAttachments.size > 0;

/**
 * `submit.success` 後の遷移先画面（`detail.show`）で確実にトースト表示するための一時通知。
 */
export type PendingToastMessage = {
  tone: 'success' | 'warning';
  message: string;
};

let pendingPostSaveToast: PendingToastMessage | null = null;

export const setPendingPostSaveToast = (toast: PendingToastMessage | null): void => {
  pendingPostSaveToast = toast;
};

export const consumePendingPostSaveToast = (): PendingToastMessage | null => {
  const next = pendingPostSaveToast;
  pendingPostSaveToast = null;
  return next;
};

/**
 * レコード保存成功後に、保留中のファイルを指定の添付ファイルフィールドへ追記する。
 */
export const flushPendingAutoAttachments = async (params: {
  appId: string;
  recordId: string;
}): Promise<{ attachedCount: number; failed: boolean }> => {
  if (pendingAutoAttachments.size === 0) {
    return { attachedCount: 0, failed: false };
  }

  // フィールドコード単位へ集約（同一ファイルの重複は除外）
  const grouped = new Map<string, File[]>();
  for (const { fieldCode, file } of pendingAutoAttachments.values()) {
    const list = grouped.get(fieldCode) ?? [];
    const duplicated = list.some(
      (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
    );
    if (!duplicated) {
      grouped.set(fieldCode, [...list, file]);
    }
  }
  pendingAutoAttachments.clear();

  try {
    const record = await getRecord<kintoneAPI.RecordData>({
      app: params.appId,
      id: params.recordId,
      guestSpaceId: GUEST_SPACE_ID,
    });

    const patch: Record<string, { value: { fileKey: string }[] }> = {};
    let attachedCount = 0;

    for (const [fieldCode, files] of grouped.entries()) {
      const existingField = record[fieldCode];
      if (existingField?.type !== 'FILE') continue;

      const existingKeys = existingField.value.map((f) => ({
        fileKey: f.fileKey,
      }));
      const uploadedKeys: { fileKey: string }[] = [];

      for (const file of files) {
        const result = await uploadFile({
          file: { name: file.name, data: file },
          guestSpaceId: GUEST_SPACE_ID,
        });
        const fileKey = result?.fileKey;
        if (typeof fileKey !== 'string' || fileKey.trim() === '') {
          throw new Error(`Invalid uploadFile response for ${file.name}`);
        }
        uploadedKeys.push({ fileKey });
        attachedCount += 1;
      }

      if (uploadedKeys.length > 0) {
        patch[fieldCode] = { value: [...existingKeys, ...uploadedKeys] };
      }
    }

    if (Object.keys(patch).length > 0) {
      await updateRecord({
        app: params.appId,
        id: params.recordId,
        record: patch,
        guestSpaceId: GUEST_SPACE_ID,
      });
    }

    return { attachedCount, failed: false };
  } catch (error) {
    console.error('[ai-ocr] Failed to auto-attach scanned file(s):', error);
    return { attachedCount: 0, failed: true };
  }
};

export const updateKintoneRecordFields = (params: {
  appId: string;
  recordId: string;
  payload: Record<string, { value: unknown }>;
}): Promise<{ revision: string }> =>
  updateRecord({
    app: params.appId,
    id: params.recordId,
    record: params.payload as Partial<kintoneAPI.RecordData>,
    guestSpaceId: GUEST_SPACE_ID,
  });
