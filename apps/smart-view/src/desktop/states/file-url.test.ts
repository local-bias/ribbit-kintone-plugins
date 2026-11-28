import { downloadFile } from '@konomi-app/kintone-utilities';
import { createStore } from '@repo/jotai';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/** 作成した URL の記録はモジュールの状態のため、テストごとに読み込み直す */
const importFileUrl = async () => {
  vi.resetModules();
  const { FILE_URL_PENDING_GRACE_MS, fileUrlAtom, MAX_FILE_URLS, retainFileUrl } = await import(
    './kintone'
  );
  /** 作成した直後の猶予を過ぎるまで時間を進める */
  const elapseGrace = () => vi.advanceTimersByTime(FILE_URL_PENDING_GRACE_MS);
  return { elapseGrace, fileUrlAtom, MAX_FILE_URLS, retainFileUrl };
};

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  downloadFile: vi.fn(),
}));

describe('fileUrlAtom: 取得した画像のURLの解放', () => {
  let createdUrls: number;

  beforeEach(() => {
    createdUrls = 0;
    vi.mocked(downloadFile).mockImplementation(async () => new Blob(['image']));
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++createdUrls}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.useFakeTimers({ toFake: ['performance'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('同じファイルは1度だけ取得する', async () => {
    const { fileUrlAtom } = await importFileUrl();
    const store = createStore();

    const first = await store.get(fileUrlAtom('a'));
    const second = await store.get(fileUrlAtom('a'));

    expect(first).toBe(second);
    expect(downloadFile).toHaveBeenCalledTimes(1);
  });

  test('上限を超えた分は、古いものから URL を解放し、次に表示するときに取得し直す', async () => {
    const { elapseGrace, fileUrlAtom, MAX_FILE_URLS } = await importFileUrl();
    const store = createStore();
    const oldest = await store.get(fileUrlAtom('file-0'));
    for (let i = 1; i < MAX_FILE_URLS; i++) {
      await store.get(fileUrlAtom(`file-${i}`));
    }
    elapseGrace();
    await store.get(fileUrlAtom(`file-${MAX_FILE_URLS}`));

    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(oldest);
    expect([...fileUrlAtom.getParams()]).not.toContain('file-0');

    vi.mocked(downloadFile).mockClear();
    const refetched = await store.get(fileUrlAtom('file-0'));
    expect(downloadFile).toHaveBeenCalledTimes(1);
    expect(refetched).not.toBe(oldest);
  });

  test('表示中の画像の URL は解放せず、表示が終わった後に上限を超えていれば解放する', async () => {
    const { elapseGrace, fileUrlAtom, MAX_FILE_URLS, retainFileUrl } = await importFileUrl();
    const store = createStore();
    const shown = await store.get(fileUrlAtom('shown'));
    const release = retainFileUrl('shown');
    const next = await store.get(fileUrlAtom('file-0'));
    for (let i = 1; i < MAX_FILE_URLS - 1; i++) {
      await store.get(fileUrlAtom(`file-${i}`));
    }
    elapseGrace();
    await store.get(fileUrlAtom(`file-${MAX_FILE_URLS - 1}`));

    // 最も古い 'shown' は表示中のため、次に古いものから解放する
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(next);
    expect([...fileUrlAtom.getParams()]).toContain('shown');

    release();
    await store.get(fileUrlAtom('file-extra'));

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(shown);
    expect([...fileUrlAtom.getParams()]).not.toContain('shown');
  });

  test('作成した直後で、まだ表示していない URL は、続けて作成しても猶予の間は解放しない', async () => {
    const { elapseGrace, fileUrlAtom, MAX_FILE_URLS, retainFileUrl } = await importFileUrl();
    const store = createStore();
    for (let i = 0; i < MAX_FILE_URLS; i++) {
      await store.get(fileUrlAtom(`shown-${i}`));
      retainFileUrl(`shown-${i}`);
    }

    // 一度に画面に入った画像の URL が続けて作られ、まだ<img>に使われていない
    const first = await store.get(fileUrlAtom('pending-1'));
    const second = await store.get(fileUrlAtom('pending-2'));

    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    expect([...fileUrlAtom.getParams()]).toEqual(
      expect.arrayContaining(['pending-1', 'pending-2'])
    );

    // 猶予を過ぎても使われなかったものは、次に作成したときに解放する
    elapseGrace();
    const third = await store.get(fileUrlAtom('pending-3'));

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(first);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(second);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(third);
  });

  test('取得できなかったファイルは URL を作らない', async () => {
    const { fileUrlAtom } = await importFileUrl();
    vi.mocked(downloadFile).mockResolvedValueOnce(undefined as unknown as Blob);
    const store = createStore();

    expect(await store.get(fileUrlAtom('missing'))).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
