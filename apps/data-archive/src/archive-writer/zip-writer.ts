import { makeZip } from 'client-zip';

export type ZipStreamEntry = {
  name: string;
  input: Uint8Array | Blob | ReadableStream<Uint8Array>;
  lastModified?: Date;
  size?: number;
};

export type ArchiveSaveMode = 'file-system' | 'blob-fallback';

export type ArchiveSaveTarget = {
  mode: ArchiveSaveMode;
  fileName: string;
  writable: WritableStream<Uint8Array>;
  finalize: () => Promise<void>;
  abort: () => Promise<void>;
};

type SaveFilePickerWindow = typeof globalThis & {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<{
    name: string;
    createWritable: () => Promise<WritableStream<Uint8Array> & { abort?: () => Promise<void> }>;
  }>;
};

/**
 * Blob フォールバック時に安全警告を出す推定サイズ目安（250MB）。
 */
export const BLOB_FALLBACK_WARN_BYTES = 250 * 1024 * 1024;

export const supportsFileSystemAccess = (): boolean =>
  typeof (globalThis as SaveFilePickerWindow).showSaveFilePicker === 'function';

/**
 * 保存先を開く。File System Access API 対応ブラウザでは必ずユーザージェスチャー（クリック）直後に呼ぶこと。
 * ユーザーがファイル選択ダイアログをキャンセルした場合は `null` を返す。
 */
export const openArchiveSaveTarget = async (
  suggestedFileName: string
): Promise<ArchiveSaveTarget | null> => {
  const picker = (globalThis as SaveFilePickerWindow).showSaveFilePicker;
  if (typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName: suggestedFileName,
        types: [
          {
            description: 'ZIP Archive',
            accept: { 'application/zip': ['.zip'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      let closed = false;
      return {
        mode: 'file-system',
        fileName: handle.name || suggestedFileName,
        writable,
        finalize: async () => {
          closed = true;
        },
        abort: async () => {
          if (!closed) {
            try {
              await writable.abort();
            } catch {
              // ignore abort error
            }
          }
        },
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return null;
      }
      throw error;
    }
  }

  // 非対応ブラウザ（Firefox / Safari 等）向け Blob ダウンロードフォールバック
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let aborted = false;

  const writable = new WritableStream<Uint8Array>({
    write(chunk) {
      const copy = new Uint8Array(new ArrayBuffer(chunk.byteLength));
      copy.set(chunk);
      chunks.push(copy);
    },
    abort() {
      aborted = true;
      chunks.length = 0;
    },
  });

  return {
    mode: 'blob-fallback',
    fileName: suggestedFileName,
    writable,
    finalize: async () => {
      if (aborted) return;
      const blob = new Blob(chunks, { type: 'application/zip' });
      chunks.length = 0;
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = suggestedFileName;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
    },
    abort: async () => {
      aborted = true;
      chunks.length = 0;
    },
  };
};

/**
 * 全エントリを無圧縮（STORE）のストリーミング ZIP として ReadableStream に変換する。
 * `records.sqlite` の HTTP Range 読み取り要件を常に満たすため compress: false を強制する。
 */
export const createUncompressedZipStream = (
  entries: AsyncIterable<ZipStreamEntry> | Iterable<ZipStreamEntry>
): ReadableStream<Uint8Array> => {
  async function* normalizedEntries() {
    for await (const entry of entries) {
      yield {
        name: entry.name,
        input: entry.input,
        lastModified: entry.lastModified ?? new Date(),
        ...(entry.size !== undefined ? { size: entry.size } : {}),
        compress: false,
      };
    }
  }
  return makeZip(normalizedEntries(), { compress: false });
};

/**
 * ストリーミング ZIP を保存先 WritableStream へ書き出す。
 */
export const pipeZipToTarget = async (
  entries: AsyncIterable<ZipStreamEntry>,
  target: ArchiveSaveTarget,
  signal?: AbortSignal
): Promise<void> => {
  const zipStream = createUncompressedZipStream(entries);
  await zipStream.pipeTo(target.writable, signal ? { signal } : undefined);
  await target.finalize();
};
