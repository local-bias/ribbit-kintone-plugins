import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';

const mocks = vi.hoisted(() => ({
  addRecord: vi.fn(),
  deleteAllRecords: vi.fn(),
  getAllRecords: vi.fn(),
  getFormFields: vi.fn(),
  updateAllRecords: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  ...mocks,
}));

const {
  buildDstRecord,
  describeBridgeOutcome,
  fetchDstProperties,
  getDstGuestSpaceId,
  runBridgeForRecord,
} = await import('./bridge-runner');

const createCondition = (overrides: Partial<PluginCondition> = {}): PluginCondition => ({
  id: 'condition-1',
  dstAppId: '2',
  dstSpaceId: null,
  isDstAppGuestSpace: false,
  srcKeyFieldCode: 'srcKey',
  dstKeyFieldCode: 'dstKey',
  bindings: [{ id: 'binding-1', type: 'field', srcFieldCode: 'name', dstFieldCode: 'name' }],
  srcQuery: '',
  dstQuery: '',
  createIfNotExists: false,
  srcConditions: [],
  triggerEvents: ['create', 'update'],
  processActions: [],
  processStatuses: [],
  deleteRelatedRecords: false,
  ...overrides,
});

const DST_PROPERTIES = {
  dstKey: { type: 'SINGLE_LINE_TEXT', code: 'dstKey', label: 'キー' },
  name: { type: 'SINGLE_LINE_TEXT', code: 'name', label: '名前' },
} as unknown as Awaited<
  ReturnType<typeof import('@konomi-app/kintone-utilities').getFormFields>
>['properties'];

const srcRecord = {
  $id: { type: '__ID__', value: '1' },
  srcKey: { type: 'SINGLE_LINE_TEXT', value: 'A' },
  name: { type: 'SINGLE_LINE_TEXT', value: '一郎' },
} as unknown as kintoneAPI.RecordData;

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    mock.mockReset();
  }
});

describe('getDstGuestSpaceId', () => {
  test('ゲストスペースのアプリではスペースIDを返す', () => {
    expect(getDstGuestSpaceId(createCondition({ isDstAppGuestSpace: true, dstSpaceId: '9' }))).toBe(
      '9'
    );
  });

  test('ゲストスペースでない場合はundefinedを返す', () => {
    expect(
      getDstGuestSpaceId(createCondition({ isDstAppGuestSpace: false, dstSpaceId: '9' }))
    ).toBeUndefined();
  });

  test('ゲストスペースでもスペースIDが未設定の場合はundefinedを返す', () => {
    expect(
      getDstGuestSpaceId(createCondition({ isDstAppGuestSpace: true, dstSpaceId: null }))
    ).toBeUndefined();
  });
});

describe('fetchDstProperties', () => {
  test('更新先アプリのフィールド情報をゲストスペースを考慮して取得する', async () => {
    mocks.getFormFields.mockResolvedValue({ properties: DST_PROPERTIES });

    await fetchDstProperties(createCondition({ isDstAppGuestSpace: true, dstSpaceId: '9' }));

    expect(mocks.getFormFields.mock.calls[0]?.[0]).toMatchObject({ app: '2', guestSpaceId: '9' });
  });
});

describe('buildDstRecord', () => {
  test('紐づけ設定に従って更新先の値を組み立てる', () => {
    expect(
      buildDstRecord({ condition: createCondition(), srcRecord, dstProperties: DST_PROPERTIES })
    ).toEqual({ name: { value: '一郎' } });
  });

  test('更新先に存在しないフィールドはスキップする', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const condition = createCondition({
      bindings: [
        { id: 'binding-1', type: 'field', srcFieldCode: 'name', dstFieldCode: 'name' },
        { id: 'binding-2', type: 'field', srcFieldCode: 'name', dstFieldCode: 'missing' },
      ],
    });

    expect(buildDstRecord({ condition, srcRecord, dstProperties: DST_PROPERTIES })).toEqual({
      name: { value: '一郎' },
    });
  });

  test('値を解決できない紐づけ設定はスキップする', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const condition = createCondition({
      bindings: [{ id: 'binding-1', type: 'field', srcFieldCode: 'missing', dstFieldCode: 'name' }],
    });

    expect(buildDstRecord({ condition, srcRecord, dstProperties: DST_PROPERTIES })).toEqual({});
  });
});

describe('runBridgeForRecord', () => {
  test('一致する連携先レコードを更新する', async () => {
    mocks.getAllRecords.mockResolvedValue([{ $id: { value: '10' } }]);
    mocks.updateAllRecords.mockResolvedValue({ records: [{ id: '10', revision: '2' }] });

    const outcome = await runBridgeForRecord({
      condition: createCondition(),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({ type: 'updated', count: 1 });
    expect(mocks.updateAllRecords.mock.calls[0]?.[0].records).toEqual([
      { id: '10', record: { name: { value: '一郎' } } },
    ]);
  });

  test('絞り込み条件をキーの条件と結合して連携先レコードを検索する', async () => {
    mocks.getAllRecords.mockResolvedValue([]);

    await runBridgeForRecord({
      condition: createCondition({ dstQuery: 'status in ("有効")' }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(mocks.getAllRecords.mock.calls[0]?.[0].query).toBe(
      '(status in ("有効")) and (dstKey in ("A"))'
    );
  });

  test('or を含む絞り込み条件でも、キーの条件が全体に掛かる', async () => {
    mocks.getAllRecords.mockResolvedValue([]);

    await runBridgeForRecord({
      condition: createCondition({ dstQuery: 'status = "未処理" or status = "対応中"' }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(mocks.getAllRecords.mock.calls[0]?.[0].query).toBe(
      '(status = "未処理" or status = "対応中") and (dstKey in ("A"))'
    );
  });

  test.each([
    ['更新', {}, ''],
    ['新規作成', { createIfNotExists: true }, ''],
    ['削除', { deleteRelatedRecords: true }, ''],
    ['更新(空白のみ)', {}, '  '],
    ['削除(空白のみ)', { deleteRelatedRecords: true }, '  '],
  ])(
    '%s の設定でも、更新元のキーが空の場合は連携先を検索せずスキップする',
    async (_label, overrides, keyValue) => {
      const outcome = await runBridgeForRecord({
        condition: createCondition(overrides),
        srcRecord: { ...srcRecord, srcKey: { type: 'SINGLE_LINE_TEXT', value: keyValue } },
        dstProperties: DST_PROPERTIES,
      });

      expect(outcome).toEqual({
        type: 'skipped',
        reason: { code: 'srcKeyEmpty', fieldCode: 'srcKey' },
      });
      expect(mocks.getAllRecords).not.toHaveBeenCalled();
      expect(mocks.updateAllRecords).not.toHaveBeenCalled();
      expect(mocks.addRecord).not.toHaveBeenCalled();
      expect(mocks.deleteAllRecords).not.toHaveBeenCalled();
    }
  );

  test('更新元にキーフィールドが無い場合はスキップする', async () => {
    const outcome = await runBridgeForRecord({
      condition: createCondition(),
      srcRecord: { name: { type: 'SINGLE_LINE_TEXT', value: '一郎' } } as kintoneAPI.RecordData,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({
      type: 'skipped',
      reason: { code: 'srcKeyFieldNotFound', fieldCode: 'srcKey' },
    });
    expect(mocks.getAllRecords).not.toHaveBeenCalled();
  });

  test('更新先にキーフィールドが無い場合はスキップする', async () => {
    const outcome = await runBridgeForRecord({
      condition: createCondition({ dstKeyFieldCode: 'missing' }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({
      type: 'skipped',
      reason: { code: 'dstKeyFieldNotFound', appId: '2', fieldCode: 'missing' },
    });
    expect(mocks.getAllRecords).not.toHaveBeenCalled();
  });

  test('連携先レコードが存在せず、新規作成しない設定ではスキップする', async () => {
    mocks.getAllRecords.mockResolvedValue([]);

    const outcome = await runBridgeForRecord({
      condition: createCondition(),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({ type: 'skipped', reason: { code: 'dstRecordNotFound' } });
    expect(mocks.addRecord).not.toHaveBeenCalled();
  });

  test('連携先レコードが存在しない場合に新規作成する', async () => {
    mocks.getAllRecords.mockResolvedValue([]);
    mocks.addRecord.mockResolvedValue({ id: '10', revision: '1' });

    const outcome = await runBridgeForRecord({
      condition: createCondition({ createIfNotExists: true }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({ type: 'created' });
    expect(mocks.addRecord.mock.calls[0]?.[0].record).toEqual({ name: { value: '一郎' } });
  });

  test('削除設定では一致する連携先レコードを削除する', async () => {
    mocks.getAllRecords.mockResolvedValue([{ $id: { value: '10' } }, { $id: { value: '11' } }]);
    mocks.deleteAllRecords.mockResolvedValue({ results: [] });

    const outcome = await runBridgeForRecord({
      condition: createCondition({ deleteRelatedRecords: true }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({ type: 'deleted', count: 2 });
    expect(mocks.deleteAllRecords.mock.calls[0]?.[0]).toMatchObject({ app: 2, ids: [10, 11] });
  });

  test('削除対象が存在しない場合はスキップする', async () => {
    mocks.getAllRecords.mockResolvedValue([]);

    const outcome = await runBridgeForRecord({
      condition: createCondition({ deleteRelatedRecords: true }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(outcome).toEqual({ type: 'skipped', reason: { code: 'deleteTargetNotFound' } });
    expect(mocks.deleteAllRecords).not.toHaveBeenCalled();
  });

  test('削除設定では紐づけ設定のフィールドを取得しない', async () => {
    mocks.getAllRecords.mockResolvedValue([]);

    await runBridgeForRecord({
      condition: createCondition({ deleteRelatedRecords: true }),
      srcRecord,
      dstProperties: DST_PROPERTIES,
    });

    expect(mocks.getAllRecords.mock.calls[0]?.[0].fields).toEqual(['$id']);
  });
});

describe('describeBridgeOutcome', () => {
  test.each([
    [{ type: 'updated', count: 3 } as const, '3'],
    [{ type: 'created' } as const, '新規作成'],
    [{ type: 'deleted', count: 2 } as const, '2'],
  ])('実行結果をアプリ名付きのメッセージに変換する', (outcome, expectedFragment) => {
    const message = describeBridgeOutcome('顧客マスタ', outcome);
    expect(message).toContain('顧客マスタ');
    expect(message).toContain(expectedFragment);
  });

  test.each([
    [{ code: 'srcKeyFieldNotFound', fieldCode: 'srcKey' } as const, 'srcKey'],
    [{ code: 'srcKeyEmpty', fieldCode: 'srcKey' } as const, '空'],
    [{ code: 'dstKeyFieldNotFound', appId: '2', fieldCode: 'dstKey' } as const, 'dstKey'],
    [{ code: 'dstRecordNotFound' } as const, '存在しない'],
    [{ code: 'deleteTargetNotFound' } as const, '削除対象'],
  ])('スキップ理由をメッセージに変換する', (reason, expectedFragment) => {
    const message = describeBridgeOutcome('顧客マスタ', { type: 'skipped', reason });
    expect(message).toContain('顧客マスタ');
    expect(message).toContain(expectedFragment);
  });
});
