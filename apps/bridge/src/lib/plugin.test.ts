import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

const { restorePluginConfigMock } = vi.hoisted(() => ({ restorePluginConfigMock: vi.fn() }));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  restorePluginConfig: restorePluginConfigMock,
}));

const {
  BULK_TRIGGER_EVENT,
  createConfig,
  getConditionField,
  getNewBinding,
  getNewCondition,
  getUpdatedStorage,
  isBulkBridgeConditionMet,
  isUsagePluginConditionMet,
  migrateConfig,
  restorePluginConfig,
} = await import('./plugin');

beforeEach(() => {
  restorePluginConfigMock.mockReset();
  vi.restoreAllMocks();
});

describe('isUsagePluginConditionMet', () => {
  test('更新先アプリ・両方のキーフィールドが揃っていれば満たす', () => {
    expect(isUsagePluginConditionMet(getNewCondition())).toBe(false);

    const condition = {
      ...getNewCondition(),
      dstAppId: '2',
      srcKeyFieldCode: 'src',
      dstKeyFieldCode: 'dst',
    };
    expect(isUsagePluginConditionMet(condition)).toBe(true);
  });

  test.each([
    ['更新先アプリが未設定', { dstAppId: '' }],
    ['更新元キーが未設定', { srcKeyFieldCode: '' }],
    ['更新先キーが未設定', { dstKeyFieldCode: '' }],
  ])('%s の場合は満たさない', (_label, overrides) => {
    const condition = {
      ...getNewCondition(),
      dstAppId: '2',
      srcKeyFieldCode: 'src',
      dstKeyFieldCode: 'dst',
      ...overrides,
    };
    expect(isUsagePluginConditionMet(condition)).toBe(false);
  });
});

describe('isBulkBridgeConditionMet', () => {
  const usableCondition = {
    ...getNewCondition(),
    dstAppId: '2',
    srcKeyFieldCode: 'src',
    dstKeyFieldCode: 'dst',
  };

  test('トリガーイベントに一括連携が含まれる場合のみ対象になる', () => {
    expect(
      isBulkBridgeConditionMet({ ...usableCondition, triggerEvents: ['create', 'update'] })
    ).toBe(false);
    expect(
      isBulkBridgeConditionMet({ ...usableCondition, triggerEvents: [BULK_TRIGGER_EVENT] })
    ).toBe(true);
    expect(
      isBulkBridgeConditionMet({
        ...usableCondition,
        triggerEvents: ['create', BULK_TRIGGER_EVENT],
      })
    ).toBe(true);
  });

  test('設定が利用条件を満たしていない場合は対象にならない', () => {
    expect(
      isBulkBridgeConditionMet({
        ...usableCondition,
        dstAppId: '',
        triggerEvents: [BULK_TRIGGER_EVENT],
      })
    ).toBe(false);
  });

  test('トリガーイベントが未設定でも例外にならない', () => {
    const condition = { ...usableCondition, triggerEvents: undefined as unknown as string[] };
    expect(isBulkBridgeConditionMet(condition)).toBe(false);
  });
});

describe('getNewBinding', () => {
  test('タイプを省略するとフィールドコピーになる', () => {
    expect(getNewBinding()).toMatchObject({ type: 'field', srcFieldCode: '', dstFieldCode: '' });
  });

  test.each([
    ['fixed', { fixedValue: '' }],
    ['concat', { concatExpression: '' }],
    ['calc', { calcExpression: '' }],
    ['date_offset', { dateOffsetSrcFieldCode: '', dateOffsetValue: 0, dateOffsetUnit: 'day' }],
  ] as const)('タイプ %s に応じた初期値を持つ', (type, expected) => {
    expect(getNewBinding(type)).toMatchObject({ type, ...expected });
  });

  test('IDは毎回異なる', () => {
    expect(getNewBinding().id).not.toBe(getNewBinding().id);
  });
});

describe('createConfig', () => {
  test('最新バージョンの初期設定を返す', () => {
    const config = createConfig();
    expect(config.version).toBe(4);
    expect(config.common).toEqual({
      showResult: false,
      isBulkBridgeEnabled: false,
      isBulkBridgeUserControlEnabled: false,
      bulkBridgeUsers: [{ type: 'user', code: '' }],
    });
    expect(config.conditions).toHaveLength(1);
  });
});

describe('migrateConfig', () => {
  const v1Condition = {
    id: 'condition-1',
    dstAppId: '2',
    dstSpaceId: null,
    isDstAppGuestSpace: false,
    srcKeyFieldCode: 'src',
    dstKeyFieldCode: 'dst',
    bindings: [{ id: 'binding-1', srcFieldCode: 'a', dstFieldCode: 'b' }],
    srcQuery: '',
    dstQuery: '',
  };

  test('バージョン1から最新バージョンへ変換する', () => {
    const migrated = migrateConfig({ version: 1, conditions: [v1Condition] } as AnyPluginConfig);

    expect(migrated.version).toBe(4);
    expect(migrated.common.showResult).toBe(false);
    expect(migrated.common.isBulkBridgeEnabled).toBe(false);
    expect(migrated.conditions[0]).toMatchObject({
      createIfNotExists: false,
      triggerEvents: ['create', 'update'],
      processActions: [],
      processStatuses: [],
      deleteRelatedRecords: false,
      srcConditions: [],
    });
  });

  test('バージョン1の紐づけ設定にタイプが補完される', () => {
    const migrated = migrateConfig({ version: 1, conditions: [v1Condition] } as AnyPluginConfig);

    expect(migrated.conditions[0]?.bindings[0]).toMatchObject({
      type: 'field',
      srcFieldCode: 'a',
      dstFieldCode: 'b',
    });
  });

  test('バージョン2の共通設定を引き継ぐ', () => {
    const migrated = migrateConfig({
      version: 2,
      common: { showResult: true },
      conditions: [{ ...v1Condition, createIfNotExists: true }],
    } as AnyPluginConfig);

    expect(migrated.version).toBe(4);
    expect(migrated.common.showResult).toBe(true);
    expect(migrated.conditions[0]?.createIfNotExists).toBe(true);
  });

  test('バージョン3に一括連携の設定が追加される', () => {
    const migrated = migrateConfig({
      version: 3,
      common: { showResult: true },
      conditions: [
        {
          ...v1Condition,
          createIfNotExists: false,
          srcConditions: [],
          triggerEvents: ['delete'],
          processActions: [],
          processStatuses: [],
          deleteRelatedRecords: true,
        },
      ],
    } as AnyPluginConfig);

    expect(migrated.version).toBe(4);
    expect(migrated.common).toEqual({
      showResult: true,
      isBulkBridgeEnabled: false,
      isBulkBridgeUserControlEnabled: false,
      bulkBridgeUsers: [{ type: 'user', code: '' }],
    });
    // 既存の設定は一括連携の対象にならない
    expect(migrated.conditions[0]?.triggerEvents).toEqual(['delete']);
    expect(migrated.conditions[0]?.deleteRelatedRecords).toBe(true);
  });

  test('最新バージョンの設定はそのまま返す', () => {
    const config = createConfig();
    config.common.isBulkBridgeEnabled = true;

    expect(migrateConfig(config)).toMatchObject({
      version: 4,
      common: { isBulkBridgeEnabled: true },
    });
  });

  test('一括連携の許可ユーザーが欠けている場合は初期値で補完する', () => {
    const config = createConfig();
    const broken = {
      ...config,
      common: { ...config.common, bulkBridgeUsers: undefined },
    } as unknown as AnyPluginConfig;

    expect(migrateConfig(broken).common.bulkBridgeUsers).toEqual([{ type: 'user', code: '' }]);
  });
});

describe('restorePluginConfig', () => {
  test('保存された設定がない場合は初期設定を返す', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    restorePluginConfigMock.mockReturnValue(null);

    const { config, error } = restorePluginConfig();

    expect(error).toBeUndefined();
    expect(config.version).toBe(4);
  });

  test('保存された設定を最新バージョンへ変換して返す', () => {
    restorePluginConfigMock.mockReturnValue({ version: 1, conditions: [] });

    const { config, error } = restorePluginConfig();

    expect(error).toBeUndefined();
    expect(config.version).toBe(4);
  });

  test('復元に失敗した場合は初期設定とエラーを返す', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    restorePluginConfigMock.mockImplementation(() => {
      throw new Error('壊れた設定');
    });

    const { config, error } = restorePluginConfig();

    expect(config.version).toBe(4);
    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe('壊れた設定');
  });
});

describe('getUpdatedStorage', () => {
  const storage = createConfig();

  test('指定した設定のプロパティを更新した新しい設定を返す', () => {
    const updated = getUpdatedStorage(storage, {
      conditionIndex: 0,
      key: 'dstAppId',
      value: '10',
    });

    expect(updated.conditions[0]?.dstAppId).toBe('10');
    // 元の設定は変更されない
    expect(storage.conditions[0]?.dstAppId).toBe('');
    expect(updated).not.toBe(storage);
  });

  test('存在しないインデックスを指定した場合は変更しない', () => {
    const updated = getUpdatedStorage(storage, {
      conditionIndex: 5,
      key: 'dstAppId',
      value: '10',
    });

    expect(updated).toEqual(storage);
  });
});

describe('getConditionField', () => {
  const storage: PluginConfig = {
    ...createConfig(),
    conditions: [{ ...getNewCondition(), dstAppId: '10' }],
  };

  test('設定された値を返す', () => {
    expect(
      getConditionField(storage, { conditionIndex: 0, key: 'dstAppId', defaultValue: '' })
    ).toBe('10');
  });

  test('存在しないインデックスの場合は既定値を返す', () => {
    expect(
      getConditionField(storage, { conditionIndex: 3, key: 'dstAppId', defaultValue: 'fallback' })
    ).toBe('fallback');
  });

  test('値がnullish の場合は既定値を返す', () => {
    const brokenStorage = {
      ...storage,
      conditions: [{ ...getNewCondition(), triggerEvents: undefined }],
    } as unknown as PluginConfig;

    expect(
      getConditionField(brokenStorage, {
        conditionIndex: 0,
        key: 'triggerEvents',
        defaultValue: ['create'],
      })
    ).toEqual(['create']);
  });
});
