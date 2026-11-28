import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';

const { getFormFieldsMock, getRecordsMock } = vi.hoisted(() => ({
  getFormFieldsMock: vi.fn(),
  getRecordsMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return { ...actual, getFormFields: getFormFieldsMock, getRecords: getRecordsMock };
});

const { lookup } = await import('./action');
const { store } = await import('@/lib/store');
const { pluginConfigAtom } = await import('@/desktop/states');

const CONDITION_ID = 'condition-1';

const condition = {
  id: CONDITION_ID,
  type: 'single',
  srcAppId: '2',
  srcField: 'コピー元',
  dstField: 'コピー先',
  filterQuery: '',
  isSrcAppGuestSpace: false,
  srcSpaceId: null,
  copies: [],
  insubtableCopies: [],
  displayFields: [],
  dynamicConditions: [],
  sortCriteria: [],
} as unknown as PluginCondition;

const attachmentProps = { conditionId: CONDITION_ID };

const createRecord = (value: string) =>
  ({ コピー先: { type: 'SINGLE_LINE_TEXT', value } }) as unknown as kintoneAPI.RecordData;

const createSrcRecord = (value: string) =>
  ({ コピー元: { type: 'SINGLE_LINE_TEXT', value } }) as unknown as kintoneAPI.RecordData;

beforeEach(() => {
  getFormFieldsMock.mockReset();
  getRecordsMock.mockReset();
  getFormFieldsMock.mockResolvedValue({
    properties: {
      コピー元: { type: 'SINGLE_LINE_TEXT', code: 'コピー元', label: 'コピー元' },
    } as unknown as kintoneAPI.FieldProperties,
  });
  store.set(pluginConfigAtom, { version: 6, conditions: [condition] } as never);
});

describe('lookup(コピー元アプリへの検索経路)', () => {
  test('該当レコードが0件の場合、レコードが見つからない旨のエラーを投げる', async () => {
    getRecordsMock.mockResolvedValue({ records: [] });

    await expect(
      lookup({ condition, record: createRecord('該当なし'), attachmentProps })
    ).rejects.toThrow('入力された値に一致するレコードが見つかりませんでした');
  });

  test('該当レコードが複数件の場合、複数見つかった旨のエラーを投げる', async () => {
    getRecordsMock.mockResolvedValue({
      records: [createSrcRecord('サンプルA'), createSrcRecord('サンプルB')],
    });

    await expect(
      lookup({ condition, record: createRecord('サンプル'), attachmentProps })
    ).rejects.toThrow(
      '入力された値に一致するレコードが複数見つかりました。取得ボタンを押して選択してください'
    );
  });

  test('取得ボタン経由(optionあり)の場合は、複数件でもエラーを投げず一覧を表示する', async () => {
    getRecordsMock.mockResolvedValue({
      records: [createSrcRecord('サンプルA'), createSrcRecord('サンプルB')],
    });
    const setShown = vi.fn();

    const record = createRecord('サンプル');
    const result = await lookup({
      condition,
      record,
      attachmentProps,
      option: { input: 'サンプル', enqueueSnackbar: vi.fn(), setShown },
    });

    expect(setShown).toHaveBeenCalledWith(true);
    expect(result).toBe(record);
  });

  test('入力値に含まれるダブルクォートをエスケープしたクエリーで検索する', async () => {
    getRecordsMock.mockResolvedValue({ records: [] });

    await expect(
      lookup({ condition, record: createRecord('A"B"C'), attachmentProps })
    ).rejects.toThrow();

    expect(getRecordsMock).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'コピー元 like "A\\"B\\"C" limit 2' })
    );
  });
});
