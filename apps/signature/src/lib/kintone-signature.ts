import { getSpaceElement, type kintoneAPI, setFieldShown } from '@konomi-app/kintone-utilities';
import type { SaveMode } from '@/schema/image';

export type UploadedFileEntry = {
  fileKey: string;
  name?: string;
  contentType?: string;
  size?: string;
};

export type PendingFieldUpload = {
  fieldCode: string;
  saveMode: SaveMode;
  file: UploadedFileEntry;
};

/**
 * PC / モバイルの両画面で安全にスペース要素を取得する。
 * `@konomi-app/kintone-utilities` の `getSpaceElement` を優先使用する。
 */
export const resolveSpaceElement = (spaceId: string): HTMLElement | null => {
  if (!spaceId) {
    return null;
  }
  try {
    return getSpaceElement(spaceId);
  } catch {
    return null;
  }
};

/**
 * 標準の添付ファイルフィールドの表示状態を切り替える。
 */
export const hideFileFieldSafely = (fieldCode: string): void => {
  if (!fieldCode) {
    return;
  }
  try {
    setFieldShown(fieldCode, false);
  } catch {
    // 対象フィールドが存在しない・非表示不可な画面では安全に無視する
  }
};

/**
 * レコードオブジェクトから楽観的ロック用のリビジョン番号を抽出する。
 */
export const extractRecordRevision = (record: RecordLike): string | undefined => {
  const rev = record.$revision?.value;
  if (typeof rev === 'string' && rev.trim().length > 0) {
    return rev.trim();
  }
  if (typeof rev === 'number' && Number.isFinite(rev)) {
    return String(rev);
  }
  return undefined;
};

/**
 * 既存の添付ファイル配列と新規アップロード済みファイルを保存方式に応じてマージする。
 */
export const mergeSignatureFiles = (params: {
  existingFiles: readonly UploadedFileEntry[];
  newFiles: readonly UploadedFileEntry[];
  saveMode: SaveMode;
}): { fileKey: string }[] => {
  const { existingFiles, newFiles, saveMode } = params;
  if (saveMode === 'replace') {
    return newFiles.map((file) => ({ fileKey: file.fileKey }));
  }
  return [...existingFiles, ...newFiles].map((file) => ({ fileKey: file.fileKey }));
};

export type RecordLike = Record<string, { type?: string; value?: unknown } | undefined>;

/**
 * 複数条件（署名枠）のアップロード結果を保存先添付ファイルフィールド単位で集約し、
 * `updateRecord` に渡すレコードペイロードを構築する。
 * 同一フィールドに複数の署名が紐づく場合、いずれかの条件が `replace` であれば既存を置き換え、
 * 新規アップロード分はすべて含める。
 */
export const buildAttachmentUpdatePayload = (params: {
  currentRecord: RecordLike;
  uploads: readonly PendingFieldUpload[];
}): Record<string, { value: { fileKey: string }[] }> => {
  const { currentRecord, uploads } = params;
  const grouped = new Map<string, { saveMode: SaveMode; files: UploadedFileEntry[] }>();

  for (const item of uploads) {
    const field = currentRecord[item.fieldCode];
    if (field?.type !== 'FILE') {
      continue;
    }
    const existingGroup = grouped.get(item.fieldCode);
    if (!existingGroup) {
      grouped.set(item.fieldCode, {
        saveMode: item.saveMode,
        files: [item.file],
      });
    } else {
      if (item.saveMode === 'replace') {
        existingGroup.saveMode = 'replace';
      }
      existingGroup.files.push(item.file);
    }
  }

  const payload: Record<string, { value: { fileKey: string }[] }> = {};
  for (const [fieldCode, group] of grouped.entries()) {
    const field = currentRecord[fieldCode];
    if (field?.type !== 'FILE') {
      continue;
    }
    const existingFiles = (field.value as UploadedFileEntry[] | undefined) ?? [];
    payload[fieldCode] = {
      value: mergeSignatureFiles({
        existingFiles,
        newFiles: group.files,
        saveMode: group.saveMode,
      }),
    };
  }

  return payload;
};

/**
 * 添付ファイルエントリがプレビュー可能な画像かどうか判定する。
 */
export const isImageAttachment = (file: { contentType?: string; name?: string }): boolean => {
  if (file.contentType?.toLowerCase().startsWith('image/')) {
    return true;
  }
  if (!file.name) {
    return false;
  }
  return /\.(png|jpe?g|webp|avif|gif)$/i.test(file.name);
};

/**
 * 添付ファイルフィールドの末尾（最新）の画像ファイルエントリを取得する。
 */
export const getLatestImageAttachment = (
  record: RecordLike,
  fieldCode: string
): kintoneAPI.field.File['value'][number] | null => {
  const field = record[fieldCode];
  if (field?.type !== 'FILE' || !Array.isArray(field.value)) {
    return null;
  }
  const files = field.value as kintoneAPI.field.File['value'];
  for (let i = files.length - 1; i >= 0; i -= 1) {
    const entry = files[i];
    if (entry && isImageAttachment(entry)) {
      return entry;
    }
  }
  return null;
};
