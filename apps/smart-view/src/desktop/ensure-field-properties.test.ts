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

const { store } = await import('@/lib/store');
const { fieldPropertiesAtom } = await import('./states/kintone');
const { ensureFieldProperties } = await import('./ensure-field-properties');

const PROPERTIES: kintoneAPI.FieldProperties = {
  文字列: {
    type: 'SINGLE_LINE_TEXT',
    code: '文字列',
    label: '文字列',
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

const PROPERTIES_WITH_IGNORED_FIELDS: kintoneAPI.FieldProperties = {
  ...PROPERTIES,
  グループ: { type: 'GROUP', code: 'グループ', label: 'グループ', noLabel: false },
} as unknown as kintoneAPI.FieldProperties;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  getAppMock.mockReset();
  getFormFieldsMock.mockReset();
});

describe('ensureFieldProperties', () => {
  it('fieldPropertiesAtomに既に値がある場合、getFormFieldsを呼ばずそのまま返す', async () => {
    store.set(fieldPropertiesAtom('app-existing'), PROPERTIES);

    const result = await ensureFieldProperties({
      appId: 'app-existing',
      guestSpaceId: undefined,
      isCacheEnabled: false,
    });

    expect(result).toEqual(PROPERTIES);
    expect(getFormFieldsMock).not.toHaveBeenCalled();
  });

  it('isCacheEnabledがfalseの場合、キャッシュを使わずgetFormFieldsを呼ぶ(getAppは呼ばない)', async () => {
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES });

    const result = await ensureFieldProperties({
      appId: 'app-no-cache',
      guestSpaceId: undefined,
      isCacheEnabled: false,
    });

    expect(result).toEqual(PROPERTIES);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
    expect(getAppMock).not.toHaveBeenCalled();
    expect(store.get(fieldPropertiesAtom('app-no-cache'))).toEqual(PROPERTIES);
  });

  it('GROUP・REFERENCE_TABLEフィールドを除外して返す', async () => {
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES_WITH_IGNORED_FIELDS });

    const result = await ensureFieldProperties({
      appId: 'app-ignored-fields',
      guestSpaceId: undefined,
      isCacheEnabled: false,
    });

    expect(result).toEqual(PROPERTIES);
    expect(result['グループ']).toBeUndefined();
  });

  it('並行呼び出しはネットワーク1回に集約される(single-flight)', async () => {
    let resolveFetch: (value: { properties: kintoneAPI.FieldProperties }) => void = () => {};
    getFormFieldsMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFetch = resolve;
      })
    );

    const first = ensureFieldProperties({
      appId: 'app-inflight',
      guestSpaceId: undefined,
      isCacheEnabled: false,
    });
    const second = ensureFieldProperties({
      appId: 'app-inflight',
      guestSpaceId: undefined,
      isCacheEnabled: false,
    });

    resolveFetch({ properties: PROPERTIES });
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult).toEqual(PROPERTIES);
    expect(secondResult).toEqual(PROPERTIES);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
  });

  it('isCacheEnabledがtrueでキャッシュヒットした場合、getFormFieldsを呼ばない', async () => {
    getAppMock.mockResolvedValue({ modifiedAt: '2026-01-01T00:00:00Z' });
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES });

    // 1回目: キャッシュミスのためgetFormFieldsを呼び、保存する
    await ensureFieldProperties({
      appId: 'app-cache-hit',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);

    // fieldPropertiesAtomをクリアし、IndexedDBキャッシュ経由の解決だけを検証する
    store.set(fieldPropertiesAtom('app-cache-hit'), {});
    getFormFieldsMock.mockClear();

    const result = await ensureFieldProperties({
      appId: 'app-cache-hit',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });

    expect(result).toEqual(PROPERTIES);
    expect(getFormFieldsMock).not.toHaveBeenCalled();
    expect(getAppMock).toHaveBeenCalled();
  });

  it('アプリのmodifiedAtが変化していた場合、キャッシュを使わず再取得して保存し直す', async () => {
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-01-01T00:00:00Z' });
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES });
    await ensureFieldProperties({
      appId: 'app-modified',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });

    store.set(fieldPropertiesAtom('app-modified'), {});
    getFormFieldsMock.mockReset();
    getAppMock.mockReset();

    const updatedProperties: kintoneAPI.FieldProperties = {
      ...PROPERTIES,
      新規: {
        type: 'SINGLE_LINE_TEXT',
        code: '新規',
        label: '新規',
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
    getAppMock.mockResolvedValueOnce({ modifiedAt: '2026-02-01T00:00:00Z' });
    getFormFieldsMock.mockResolvedValueOnce({ properties: updatedProperties });

    const result = await ensureFieldProperties({
      appId: 'app-modified',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });

    expect(result).toEqual(updatedProperties);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
  });

  it('getAppが失敗した場合、キャッシュを使わず通常のfetchにフォールバックする', async () => {
    getAppMock.mockRejectedValueOnce(new Error('network error'));
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES });

    const result = await ensureFieldProperties({
      appId: 'app-getapp-fails',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });

    expect(result).toEqual(PROPERTIES);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(1);
  });

  it('アプリが異なればキャッシュが衝突しない', async () => {
    getAppMock.mockResolvedValue({ modifiedAt: '2026-01-01T00:00:00Z' });
    getFormFieldsMock.mockResolvedValueOnce({ properties: PROPERTIES });
    await ensureFieldProperties({
      appId: 'app-a',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });

    const otherProperties: kintoneAPI.FieldProperties = {
      別フィールド: {
        type: 'SINGLE_LINE_TEXT',
        code: '別フィールド',
        label: '別フィールド',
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
    getFormFieldsMock.mockResolvedValueOnce({ properties: otherProperties });

    const result = await ensureFieldProperties({
      appId: 'app-b',
      guestSpaceId: undefined,
      isCacheEnabled: true,
    });

    expect(result).toEqual(otherProperties);
    expect(getFormFieldsMock).toHaveBeenCalledTimes(2);
  });
});
