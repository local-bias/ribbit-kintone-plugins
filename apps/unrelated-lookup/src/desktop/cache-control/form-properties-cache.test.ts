import 'fake-indexeddb/auto';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getAppMock, getFormFieldsMock } = vi.hoisted(() => ({
  getAppMock: vi.fn(),
  getFormFieldsMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    getApp: getAppMock,
    getFormFields: getFormFieldsMock,
  };
});

const { resolveUpdatedFieldCode } = await import('./form-properties-cache');
const { idbStore } = await import('./idb-store');
const { isPersistenceAvailable } = await import('./persistent-cache');

const PROPERTIES_WITH_UPDATED_TIME = {
  更新日時: { type: 'UPDATED_TIME', code: '更新日時', label: '', noLabel: false },
} as unknown as kintoneAPI.FieldProperties;

const PROPERTIES_WITHOUT_UPDATED_TIME = {
  文字列: {
    type: 'SINGLE_LINE_TEXT',
    code: '文字列',
    label: '',
    noLabel: false,
    required: false,
    unique: false,
    maxLength: '',
    minLength: '',
    defaultValue: '',
    expression: '',
    hideExpression: false,
  },
} as unknown as kintoneAPI.FieldProperties;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  getAppMock.mockReset();
  getFormFieldsMock.mockReset();
});

describe('resolveUpdatedFieldCode', () => {
  it('初回はgetFormFieldsとgetAppの両方を呼び、解決結果を保存する', async () => {
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITH_UPDATED_TIME });
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-01-01T00:00:00Z' });

    const result = await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });

    expect(result).toBe('更新日時');
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
    expect(getAppMock).toHaveBeenCalledTimes(1);
  });

  it('modifiedAtが前回と一致する場合、getFormFieldsを呼ばずキャッシュを返す', async () => {
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITH_UPDATED_TIME });
    getAppMock.mockResolvedValue({ modifiedAt: '2026-01-01T00:00:00Z' });
    await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });

    getFormFieldsMock.mockReset();
    getAppMock.mockClear();

    const result = await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });

    expect(result).toBe('更新日時');
    expect(getFormFieldsMock).not.toHaveBeenCalled();
    expect(getAppMock).toHaveBeenCalledTimes(1);
  });

  it('アプリのmodifiedAtが変化していた場合は、キャッシュを使わず必ず最新のフィールド定義を再取得する', async () => {
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITHOUT_UPDATED_TIME });
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-01-01T00:00:00Z' });
    const first = await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });
    expect(first).toBeNull();

    // アプリ設定が変更され、更新日時フィールドが新たに追加されたケースを模す。
    // getAppは「有効性チェック」と「最新値の再取得」の2回呼ばれるため、両方分を用意する
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-02-01T00:00:00Z' });
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITH_UPDATED_TIME });
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-02-01T00:00:00Z' });

    const second = await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });

    expect(second).toBe('更新日時');
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });

  it('srcAppIdが異なれば別のキャッシュエントリとして扱われる(ログインユーザーでスコープを絞らず共有される)', async () => {
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITH_UPDATED_TIME });
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-01-01T00:00:00Z' });
    await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });

    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITHOUT_UPDATED_TIME });
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-01-01T00:00:00Z' });
    const result = await resolveUpdatedFieldCode({ srcAppId: '2', guestSpaceId: undefined });

    expect(result).toBeNull();
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });
});

describe('quota超過時の挙動(persistent-cacheとの永続化フラグ共有)', () => {
  it('put失敗時は例外を投げず、レコードキャッシュ側の永続化も無効化する', async () => {
    const quotaError = new DOMException('quota exceeded', 'QuotaExceededError');
    const putSpy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw quotaError;
    });

    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITH_UPDATED_TIME });
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-01-01T00:00:00Z' });

    const result = await resolveUpdatedFieldCode({ srcAppId: '1', guestSpaceId: undefined });

    putSpy.mockRestore();
    // 解決自体はエラーにならず正常に値を返す
    expect(result).toBe('更新日時');
    // レコードキャッシュ側と共有しているフラグが無効化されている(record-cache側も次回以降書き込みを試みなくなる)
    expect(isPersistenceAvailable()).toBe(false);
    expect(await idbStore.get('konomi-lookup-plus-form-properties:1:')).toBeUndefined();
  });
});
