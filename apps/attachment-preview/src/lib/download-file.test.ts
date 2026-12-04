import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearDownloadCache,
  downloadAttachmentFile,
  MAX_CACHE_BYTES,
  MAX_CACHE_ENTRIES,
} from './download-file';

function createSizedBlob(content: string, fakeSize: number): Blob {
  const blob = new Blob([content], { type: 'application/octet-stream' });
  Object.defineProperty(blob, 'size', { value: fakeSize });
  return blob;
}

describe('downloadAttachmentFile', () => {
  afterEach(() => {
    clearDownloadCache();
    vi.restoreAllMocks();
  });

  it('通常スペースのエンドポイントへ URL エンコード済み fileKey でリクエストする', async () => {
    const expectedBlob = new Blob(['hello'], { type: 'text/plain' });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(expectedBlob, { status: 200, headers: { 'Content-Type': 'text/plain' } })
      );

    const result = await downloadAttachmentFile({ fileKey: 'key+with=special' });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/k/v1/file.json?fileKey=key%2Bwith%3Dspecial',
      expect.objectContaining({
        method: 'GET',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      })
    );
    expect(await result.text()).toBe('hello');
  });

  it('ゲストスペース ID が指定された場合はゲストスペース用パスを使う', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(new Blob(['guest']), { status: 200 }));

    await downloadAttachmentFile({ fileKey: 'file-1', guestSpaceId: 42 });

    expect(fetchSpy).toHaveBeenCalledWith(
      '/k/guest/42/v1/file.json?fileKey=file-1',
      expect.anything()
    );
  });

  it('HTTP エラー時は例外をスローし、失敗結果をキャッシュしない', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 'CB_VA01', message: 'invalid' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(new Response(new Blob(['recovered']), { status: 200 }));

    await expect(downloadAttachmentFile({ fileKey: 'retry-key' })).rejects.toThrow('status: 400');

    const recovered = await downloadAttachmentFile({ fileKey: 'retry-key' });
    expect(await recovered.text()).toBe('recovered');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('成功した Blob はキャッシュされ、件数上限を超えると古いエントリから破棄される', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      return new Response(new Blob([String(url)]), { status: 200 });
    });

    await downloadAttachmentFile({ fileKey: 'key-0' });
    await downloadAttachmentFile({ fileKey: 'key-0' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    for (let i = 1; i <= MAX_CACHE_ENTRIES; i++) {
      await downloadAttachmentFile({ fileKey: `key-${i}` });
    }
    expect(fetchSpy).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES + 1);

    await downloadAttachmentFile({ fileKey: 'key-0' });
    expect(fetchSpy).toHaveBeenCalledTimes(MAX_CACHE_ENTRIES + 2);
  });

  it('単体で総バイト数上限を超える Blob はキャッシュせず、総バイト数超過時は古いエントリを破棄する', async () => {
    const halfPlus = Math.floor(MAX_CACHE_BYTES * 0.6);
    const overLimit = MAX_CACHE_BYTES + 1;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const urlStr = String(url);
      const fakeBlob = urlStr.includes('huge')
        ? createSizedBlob('huge', overLimit)
        : createSizedBlob(urlStr, halfPlus);
      return {
        ok: true,
        status: 200,
        blob: async () => fakeBlob,
      } as Response;
    });

    // 上限超え単体ファイルはキャッシュされない
    await downloadAttachmentFile({ fileKey: 'huge-1' });
    await downloadAttachmentFile({ fileKey: 'huge-1' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // 60% のファイルを 2 件取得すると、2 件目の追加時に 1 件目が追い出される
    await downloadAttachmentFile({ fileKey: 'large-a' });
    await downloadAttachmentFile({ fileKey: 'large-b' });
    expect(fetchSpy).toHaveBeenCalledTimes(4);

    // large-b はキャッシュヒット、large-a は追い出されているため再取得される
    await downloadAttachmentFile({ fileKey: 'large-b' });
    expect(fetchSpy).toHaveBeenCalledTimes(4);

    await downloadAttachmentFile({ fileKey: 'large-a' });
    expect(fetchSpy).toHaveBeenCalledTimes(5);
  });
});
