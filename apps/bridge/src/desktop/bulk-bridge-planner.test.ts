import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';
import type { BulkBridgePlan } from './bulk-bridge-planner';

const { getAllRecordsMock } = vi.hoisted(() => ({
  getAllRecordsMock: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  getAllRecords: getAllRecordsMock,
}));

const { buildSrcQuery, filterSrcRecordsByConditions, intersectBulkBridgePlans, planBulkBridge } =
  await import('./bulk-bridge-planner');

const createPlan = (overrides: Partial<BulkBridgePlan> = {}): BulkBridgePlan => ({
  updates: [],
  creates: [],
  deleteIds: [],
  skippedCount: 0,
  skipReasons: [],
  ...overrides,
});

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
  triggerEvents: ['bulk'],
  processActions: [],
  processStatuses: [],
  deleteRelatedRecords: false,
  ...overrides,
});

/** キーとなるフィールドが文字列型の、更新先アプリのフィールド情報 */
const TEXT_PROPERTIES = {
  dstKey: { type: 'SINGLE_LINE_TEXT', code: 'dstKey', label: 'キー' },
  name: { type: 'SINGLE_LINE_TEXT', code: 'name', label: '名前' },
} as unknown as Awaited<
  ReturnType<typeof import('@konomi-app/kintone-utilities').getFormFields>
>['properties'];

const NUMBER_PROPERTIES = {
  dstKey: { type: 'NUMBER', code: 'dstKey', label: 'キー' },
  name: { type: 'SINGLE_LINE_TEXT', code: 'name', label: '名前' },
} as unknown as typeof TEXT_PROPERTIES;

const srcRecord = (key: string, name: string): kintoneAPI.RecordData =>
  ({
    $id: { type: '__ID__', value: '1' },
    srcKey: { type: 'SINGLE_LINE_TEXT', value: key },
    name: { type: 'SINGLE_LINE_TEXT', value: name },
  }) as unknown as kintoneAPI.RecordData;

const dstRecord = (id: string, key: string): kintoneAPI.RecordData =>
  ({
    $id: { type: '__ID__', value: id },
    dstKey: { type: 'SINGLE_LINE_TEXT', value: key },
  }) as unknown as kintoneAPI.RecordData;

const noopProgress = () => undefined;

beforeEach(() => {
  getAllRecordsMock.mockReset();
});

describe('buildSrcQuery', () => {
  test('一覧の絞り込み条件と設定の実行条件を結合する', () => {
    expect(buildSrcQuery('status = "有効"', 'price > 100')).toBe(
      '(status = "有効") and (price > 100)'
    );
  });

  test('一覧の絞り込み条件のみの場合はそれだけを使用する', () => {
    expect(buildSrcQuery('status = "有効"', '')).toBe('(status = "有効")');
  });

  test('設定の実行条件のみの場合はそれだけを使用する', () => {
    expect(buildSrcQuery('', 'price > 100')).toBe('(price > 100)');
  });

  test('どちらも空の場合は絞り込まない', () => {
    expect(buildSrcQuery('', '')).toBe('');
    expect(buildSrcQuery('   ', '  ')).toBe('');
  });

  test('or を含む条件が結合時に意図せず解釈されないよう括弧で囲む', () => {
    expect(buildSrcQuery('a = "1" or b = "2"', 'c = "3"')).toBe(
      '(a = "1" or b = "2") and (c = "3")'
    );
  });
});

describe('filterSrcRecordsByConditions', () => {
  const records = [
    {
      $id: { type: '__ID__', value: '1' },
      status: { type: 'SINGLE_LINE_TEXT', value: '完了' },
    },
    {
      $id: { type: '__ID__', value: '2' },
      status: { type: 'SINGLE_LINE_TEXT', value: '作業中' },
    },
  ] as unknown as kintoneAPI.RecordData[];

  test('条件が未設定の場合はすべてのレコードを返す', () => {
    expect(filterSrcRecordsByConditions(records, [])).toBe(records);
  });

  test('条件に一致するレコードだけを返す', () => {
    const filtered = filterSrcRecordsByConditions(records, [
      { fieldCode: 'status', conditionType: 'equal', conditionValue: '完了' },
    ] as Parameters<typeof filterSrcRecordsByConditions>[1]);

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.$id?.value).toBe('1');
  });

  test('複数の条件をすべて満たすレコードだけを返す', () => {
    const filtered = filterSrcRecordsByConditions(records, [
      { fieldCode: 'status', conditionType: 'equal', conditionValue: '完了' },
      { fieldCode: 'status', conditionType: 'equal', conditionValue: '作業中' },
    ] as Parameters<typeof filterSrcRecordsByConditions>[1]);

    expect(filtered).toEqual([]);
  });
});

describe('planBulkBridge', () => {
  test('キーが一致する連携先レコードを1回のクエリでまとめて取得する', async () => {
    getAllRecordsMock.mockResolvedValue([dstRecord('10', 'A'), dstRecord('20', 'B')]);

    const plan = await planBulkBridge({
      condition: createCondition(),
      srcRecords: [srcRecord('A', '一郎'), srcRecord('B', '二郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).toHaveBeenCalledTimes(1);
    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe('dstKey in ("A","B")');
    expect(plan.updates).toEqual([
      { id: '10', record: { name: { value: '一郎' } } },
      { id: '20', record: { name: { value: '二郎' } } },
    ]);
    expect(plan.creates).toEqual([]);
    expect(plan.skippedCount).toBe(0);
  });

  test('絞り込み条件が設定されている場合はキーの条件と結合する', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    await planBulkBridge({
      condition: createCondition({ dstQuery: 'status in ("有効")' }),
      srcRecords: [srcRecord('A', '一郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe(
      '(status in ("有効")) and (dstKey in ("A"))'
    );
  });

  test('or を含む絞り込み条件でも、キーの条件が全体に掛かる', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    await planBulkBridge({
      condition: createCondition({ dstQuery: 'status = "未処理" or status = "対応中"' }),
      srcRecords: [srcRecord('A', '一郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe(
      '(status = "未処理" or status = "対応中") and (dstKey in ("A"))'
    );
  });

  test('レコードごとに照合する場合も、or を含む絞り込み条件にキーの条件が全体に掛かる', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    await planBulkBridge({
      condition: createCondition({ dstQuery: 'status = "未処理" or status = "対応中"' }),
      srcRecords: [
        {
          $id: { value: '1' },
          srcKey: { type: 'CHECK_BOX', value: ['A'] },
          name: { type: 'SINGLE_LINE_TEXT', value: '一郎' },
        } as unknown as kintoneAPI.RecordData,
      ],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe(
      '(status = "未処理" or status = "対応中") and (dstKey in ("A"))'
    );
  });

  test('まとめて照合するクエリ(in)でも、キー値をエスケープする', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    await planBulkBridge({
      condition: createCondition(),
      srcRecords: [srcRecord('12" パイプ', '一郎'), srcRecord('x") or $id > ("0', '二郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe(
      'dstKey in ("12\\" パイプ","x\\") or $id > (\\"0")'
    );
  });

  test('まとめて照合するクエリ(= の or)でも、キー値をエスケープする', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    await planBulkBridge({
      condition: createCondition(),
      srcRecords: [srcRecord('a"b', '一郎'), srcRecord('c\\d', '二郎')],
      dstProperties: {
        ...TEXT_PROPERTIES,
        dstKey: { type: 'DATE', code: 'dstKey', label: 'キー' },
      } as unknown as typeof TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe(
      '(dstKey = "a\\"b" or dstKey = "c\\\\d")'
    );
  });

  test('数値キーの連携先でも、空のキーが値0のレコードに一致しない', async () => {
    getAllRecordsMock.mockResolvedValue([
      { $id: { value: '10' }, dstKey: { type: 'NUMBER', value: '0' } },
    ]);

    const plan = await planBulkBridge({
      condition: createCondition(),
      srcRecords: [
        {
          $id: { value: '1' },
          srcKey: { type: 'NUMBER', value: '' },
          name: { type: 'SINGLE_LINE_TEXT', value: '一郎' },
        } as unknown as kintoneAPI.RecordData,
      ],
      dstProperties: NUMBER_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).not.toHaveBeenCalled();
    expect(plan.updates).toEqual([]);
    expect(plan.skipReasons).toEqual([{ code: 'srcKeyEmpty', fieldCode: 'srcKey' }]);
  });

  test('キーが空の更新元レコードは照合の対象から外し、スキップとして数える', async () => {
    getAllRecordsMock.mockResolvedValue([dstRecord('10', 'A')]);

    const plan = await planBulkBridge({
      condition: createCondition({ createIfNotExists: true }),
      srcRecords: [srcRecord('A', '一郎'), srcRecord('', '二郎'), srcRecord('  ', '三郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe('dstKey in ("A")');
    expect(plan.updates).toEqual([{ id: '10', record: { name: { value: '一郎' } } }]);
    expect(plan.creates).toEqual([]);
    expect(plan.skippedCount).toBe(2);
    expect(plan.skipReasons).toEqual([{ code: 'srcKeyEmpty', fieldCode: 'srcKey' }]);
  });

  test('削除設定でも、キーが空の更新元レコードからは削除対象を集めない', async () => {
    const plan = await planBulkBridge({
      condition: createCondition({ deleteRelatedRecords: true }),
      srcRecords: [srcRecord('', '一郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).not.toHaveBeenCalled();
    expect(plan.deleteIds).toEqual([]);
    expect(plan.skippedCount).toBe(1);
    expect(plan.skipReasons).toEqual([{ code: 'srcKeyEmpty', fieldCode: 'srcKey' }]);
  });

  test('レコードごとに照合する場合も、キーが空の更新元レコードは検索しない', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    const plan = await planBulkBridge({
      condition: createCondition({ deleteRelatedRecords: true }),
      srcRecords: [
        {
          $id: { value: '1' },
          srcKey: { type: 'CHECK_BOX', value: [] },
          name: { type: 'SINGLE_LINE_TEXT', value: '一郎' },
        } as unknown as kintoneAPI.RecordData,
      ],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).not.toHaveBeenCalled();
    expect(plan.deleteIds).toEqual([]);
    expect(plan.skipReasons).toEqual([{ code: 'srcKeyEmpty', fieldCode: 'srcKey' }]);
  });

  test('数値キーの表記ゆれを吸収して突き合わせる', async () => {
    getAllRecordsMock.mockResolvedValue([
      { $id: { value: '10' }, dstKey: { type: 'NUMBER', value: '100' } },
    ]);

    const plan = await planBulkBridge({
      condition: createCondition({ createIfNotExists: true }),
      srcRecords: [
        {
          $id: { value: '1' },
          srcKey: { type: 'NUMBER', value: '100.0' },
          name: { type: 'SINGLE_LINE_TEXT', value: '一郎' },
        } as unknown as kintoneAPI.RecordData,
      ],
      dstProperties: NUMBER_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(plan.updates).toEqual([{ id: '10', record: { name: { value: '一郎' } } }]);
    expect(plan.creates).toEqual([]);
  });

  test('英字の大文字小文字が異なるだけのキーも取りこぼさない', async () => {
    getAllRecordsMock.mockResolvedValue([dstRecord('10', 'ABC')]);

    const plan = await planBulkBridge({
      condition: createCondition({ createIfNotExists: true }),
      srcRecords: [srcRecord('abc', '一郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(plan.updates).toEqual([{ id: '10', record: { name: { value: '一郎' } } }]);
    expect(plan.creates).toEqual([]);
  });

  test('連携先レコードが存在せず、新規作成しない設定ではスキップする', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    const plan = await planBulkBridge({
      condition: createCondition(),
      srcRecords: [srcRecord('A', '一郎'), srcRecord('B', '二郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(plan.updates).toEqual([]);
    expect(plan.creates).toEqual([]);
    expect(plan.skippedCount).toBe(2);
    expect(plan.skipReasons).toEqual([{ code: 'dstRecordNotFound' }]);
  });

  test('同じキーの更新元レコードが複数あっても、新規作成は1件にまとめる', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    const plan = await planBulkBridge({
      condition: createCondition({ createIfNotExists: true }),
      srcRecords: [srcRecord('A', '一郎'), srcRecord('A', '一郎(修正)')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    // 逐次実行した場合と同じく、最後の更新元レコードの値が残る
    expect(plan.creates).toEqual([{ key: 'A', record: { name: { value: '一郎(修正)' } } }]);
  });

  test('同じ連携先レコードが複数回対象になった場合は、最後の内容で1件だけ更新する', async () => {
    getAllRecordsMock.mockResolvedValue([dstRecord('10', 'A')]);

    const plan = await planBulkBridge({
      condition: createCondition(),
      srcRecords: [srcRecord('A', '一郎'), srcRecord('A', '一郎(修正)')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(plan.updates).toEqual([{ id: '10', record: { name: { value: '一郎(修正)' } } }]);
  });

  test('削除設定では、対象の連携先レコードIDを重複なく集める', async () => {
    getAllRecordsMock.mockResolvedValue([dstRecord('10', 'A'), dstRecord('11', 'A')]);

    const plan = await planBulkBridge({
      condition: createCondition({ deleteRelatedRecords: true }),
      srcRecords: [srcRecord('A', '一郎'), srcRecord('A', '二郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(plan.deleteIds).toEqual([10, 11]);
    expect(plan.updates).toEqual([]);
  });

  test('キー値が多い場合はクエリを分割して取得する', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    const srcRecords = Array.from({ length: 250 }, (_, i) => srcRecord(`KEY-${i}`, `名前${i}`));
    await planBulkBridge({
      condition: createCondition(),
      srcRecords,
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).toHaveBeenCalledTimes(3);
  });

  test('複数値を持つキーフィールドは、レコードごとのクエリにフォールバックする', async () => {
    getAllRecordsMock.mockResolvedValue([]);

    const srcRecords = [
      {
        $id: { value: '1' },
        srcKey: { type: 'CHECK_BOX', value: ['A', 'B'] },
        name: { type: 'SINGLE_LINE_TEXT', value: '一郎' },
      },
      {
        $id: { value: '2' },
        srcKey: { type: 'CHECK_BOX', value: ['C'] },
        name: { type: 'SINGLE_LINE_TEXT', value: '二郎' },
      },
    ] as unknown as kintoneAPI.RecordData[];

    await planBulkBridge({
      condition: createCondition(),
      srcRecords,
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).toHaveBeenCalledTimes(2);
    expect(getAllRecordsMock.mock.calls[0]?.[0].query).toBe('dstKey in ("A","B")');
  });

  test('更新先アプリにキーフィールドが存在しない場合は理由を返す', async () => {
    const plan = await planBulkBridge({
      condition: createCondition({ dstKeyFieldCode: 'missing' }),
      srcRecords: [srcRecord('A', '一郎')],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(getAllRecordsMock).not.toHaveBeenCalled();
    expect(plan.skippedCount).toBe(1);
    expect(plan.skipReasons).toEqual([
      { code: 'dstKeyFieldNotFound', appId: '2', fieldCode: 'missing' },
    ]);
  });

  test('キーフィールドを持たない更新元レコードはスキップする', async () => {
    getAllRecordsMock.mockResolvedValue([dstRecord('10', 'A')]);

    const plan = await planBulkBridge({
      condition: createCondition(),
      srcRecords: [
        srcRecord('A', '一郎'),
        { $id: { value: '2' }, name: { type: 'SINGLE_LINE_TEXT', value: '二郎' } },
      ] as unknown as kintoneAPI.RecordData[],
      dstProperties: TEXT_PROPERTIES,
      onProgress: noopProgress,
    });

    expect(plan.updates).toHaveLength(1);
    expect(plan.skippedCount).toBe(1);
    expect(plan.skipReasons).toEqual([{ code: 'srcKeyFieldNotFound', fieldCode: 'srcKey' }]);
  });
});

describe('intersectBulkBridgePlans', () => {
  test('承認された更新のうち、最新の計画にも残っているものだけを実行する', () => {
    const approved = createPlan({
      updates: [
        { id: '10', record: { name: { value: '一郎' } } },
        { id: '11', record: { name: { value: '二郎' } } },
      ],
    });
    // 承認後に連携先レコード11が削除された想定
    const latest = createPlan({
      updates: [{ id: '10', record: { name: { value: '一郎(最新)' } } }],
    });

    const plan = intersectBulkBridgePlans(approved, latest);

    // 最新の値で更新しつつ、消えたレコードへの更新は送らない
    expect(plan.updates).toEqual([{ id: '10', record: { name: { value: '一郎(最新)' } } }]);
  });

  test('承認後に増えた更新対象は実行しない', () => {
    const approved = createPlan({ updates: [{ id: '10', record: {} }] });
    const latest = createPlan({
      updates: [
        { id: '10', record: {} },
        { id: '99', record: {} },
      ],
    });

    expect(intersectBulkBridgePlans(approved, latest).updates).toEqual([{ id: '10', record: {} }]);
  });

  test('承認後に連携先レコードが作られたキーは新規作成しない', () => {
    const approved = createPlan({
      creates: [
        { key: 'A', record: { name: { value: '一郎' } } },
        { key: 'B', record: { name: { value: '二郎' } } },
      ],
    });
    // キーAは他のユーザーが作成済みになり、最新の計画では作成対象から外れている
    const latest = createPlan({ creates: [{ key: 'B', record: { name: { value: '二郎' } } }] });

    expect(intersectBulkBridgePlans(approved, latest).creates).toEqual([
      { key: 'B', record: { name: { value: '二郎' } } },
    ]);
  });

  test('承認後に増えたキーは新規作成しない', () => {
    const approved = createPlan({ creates: [{ key: 'A', record: {} }] });
    const latest = createPlan({
      creates: [
        { key: 'A', record: {} },
        { key: 'Z', record: {} },
      ],
    });

    expect(intersectBulkBridgePlans(approved, latest).creates).toEqual([{ key: 'A', record: {} }]);
  });

  test('承認された削除のうち、まだ存在するレコードだけを削除する', () => {
    const approved = createPlan({ deleteIds: [10, 11] });
    const latest = createPlan({ deleteIds: [10] });

    expect(intersectBulkBridgePlans(approved, latest).deleteIds).toEqual([10]);
  });

  test('承認後に増えた削除対象は削除しない', () => {
    const approved = createPlan({ deleteIds: [10] });
    const latest = createPlan({ deleteIds: [10, 99] });

    expect(intersectBulkBridgePlans(approved, latest).deleteIds).toEqual([10]);
  });

  test('承認された内容が空であれば何も実行しない', () => {
    const latest = createPlan({
      updates: [{ id: '10', record: {} }],
      creates: [{ key: 'A', record: {} }],
      deleteIds: [20],
    });

    const plan = intersectBulkBridgePlans(createPlan(), latest);

    expect(plan.updates).toEqual([]);
    expect(plan.creates).toEqual([]);
    expect(plan.deleteIds).toEqual([]);
  });

  test('スキップ情報は最新の計画のものを引き継ぐ', () => {
    const approved = createPlan({ skippedCount: 0, skipReasons: [] });
    const latest = createPlan({
      skippedCount: 3,
      skipReasons: [{ code: 'dstRecordNotFound' }],
    });

    const plan = intersectBulkBridgePlans(approved, latest);

    expect(plan.skippedCount).toBe(3);
    expect(plan.skipReasons).toEqual([{ code: 'dstRecordNotFound' }]);
  });
});
