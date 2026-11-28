import { describe, expect, test } from 'vitest';
import {
  AnyPluginConfigSchema,
  BindingSchema,
  BindingTypeEnum,
  BulkBridgeUserSchema,
  FieldConditionValueSchema,
  LatestPluginConditionSchema,
  PluginConfigV4Schema,
} from './plugin-config';

const validCondition = {
  id: 'condition-1',
  dstAppId: '2',
  dstSpaceId: null,
  isDstAppGuestSpace: false,
  srcKeyFieldCode: 'src',
  dstKeyFieldCode: 'dst',
  bindings: [{ id: 'binding-1', dstFieldCode: 'name', type: 'field', srcFieldCode: 'name' }],
  srcQuery: '',
  dstQuery: '',
  createIfNotExists: false,
  srcConditions: [],
  triggerEvents: ['create', 'update'],
  processActions: [],
  processStatuses: [],
  deleteRelatedRecords: false,
};

const validCommon = {
  showResult: false,
  isBulkBridgeEnabled: false,
  isBulkBridgeUserControlEnabled: false,
  bulkBridgeUsers: [{ type: 'user', code: '' }],
};

describe('BindingTypeEnum', () => {
  test('サポートする更新タイプを網羅している', () => {
    expect(BindingTypeEnum.options).toEqual([
      'field',
      'fixed',
      'concat',
      'calc',
      'date_offset',
    ]);
  });
});

describe('BindingSchema', () => {
  test('タイプが未設定の紐づけ設定も受け付ける', () => {
    expect(
      BindingSchema.safeParse({ id: 'binding-1', dstFieldCode: 'name' }).success
    ).toBe(true);
  });

  test('タイプ固有のフィールドを保持する', () => {
    const parsed = BindingSchema.parse({
      id: 'binding-1',
      dstFieldCode: 'total',
      type: 'date_offset',
      dateOffsetSrcFieldCode: 'date',
      dateOffsetValue: -3,
      dateOffsetUnit: 'month',
    });

    expect(parsed).toMatchObject({ dateOffsetValue: -3, dateOffsetUnit: 'month' });
  });

  test('未知の更新タイプは受け付けない', () => {
    expect(
      BindingSchema.safeParse({ id: 'binding-1', dstFieldCode: 'name', type: 'unknown' }).success
    ).toBe(false);
  });

  test('日付オフセットの単位は日・月・年のみ受け付ける', () => {
    expect(
      BindingSchema.safeParse({
        id: 'binding-1',
        dstFieldCode: 'date',
        type: 'date_offset',
        dateOffsetUnit: 'week',
      }).success
    ).toBe(false);
  });
});

describe('BulkBridgeUserSchema', () => {
  test.each(['user', 'group', 'organization'])('種別 %s を受け付ける', (type) => {
    expect(BulkBridgeUserSchema.safeParse({ type, code: 'a' }).success).toBe(true);
  });

  test('未知の種別は受け付けない', () => {
    expect(BulkBridgeUserSchema.safeParse({ type: 'role', code: 'a' }).success).toBe(false);
  });
});

describe('FieldConditionValueSchema', () => {
  test('条件タイプごとの追加プロパティを保持する', () => {
    const parsed = FieldConditionValueSchema.parse({
      fieldCode: 'status',
      conditionType: 'equal',
      conditionValue: '完了',
    });

    expect(parsed).toMatchObject({ conditionValue: '完了' });
  });

  test('フィールドコードが無い条件は受け付けない', () => {
    expect(FieldConditionValueSchema.safeParse({ conditionType: 'always' }).success).toBe(false);
  });
});

describe('PluginConfigV4Schema', () => {
  test('共通設定と条件が揃っていれば検証を通る', () => {
    expect(
      PluginConfigV4Schema.safeParse({
        version: 4,
        common: validCommon,
        conditions: [validCondition],
      }).success
    ).toBe(true);
  });

  test('一括連携の設定が欠けている場合は検証に失敗する', () => {
    const { isBulkBridgeEnabled, ...incompleteCommon } = validCommon;

    expect(
      PluginConfigV4Schema.safeParse({
        version: 4,
        common: incompleteCommon,
        conditions: [validCondition],
      }).success
    ).toBe(false);
  });

  test('トリガーイベントには任意の文字列を設定できる', () => {
    const parsed = PluginConfigV4Schema.parse({
      version: 4,
      common: validCommon,
      conditions: [{ ...validCondition, triggerEvents: ['bulk'] }],
    });

    expect(parsed.conditions[0]?.triggerEvents).toEqual(['bulk']);
  });
});

describe('AnyPluginConfigSchema', () => {
  test('バージョン1の設定を検証できる', () => {
    const { createIfNotExists, srcConditions, triggerEvents, ...v1Condition } = {
      ...validCondition,
      processActions: undefined,
      processStatuses: undefined,
      deleteRelatedRecords: undefined,
      bindings: [{ id: 'binding-1', srcFieldCode: 'a', dstFieldCode: 'b' }],
    };

    expect(
      AnyPluginConfigSchema.safeParse({ version: 1, conditions: [v1Condition] }).success
    ).toBe(true);
  });

  test('バージョン4の設定を検証できる', () => {
    expect(
      AnyPluginConfigSchema.safeParse({
        version: 4,
        common: validCommon,
        conditions: [validCondition],
      }).success
    ).toBe(true);
  });

  test('未知のバージョンは受け付けない', () => {
    expect(
      AnyPluginConfigSchema.safeParse({ version: 99, common: validCommon, conditions: [] }).success
    ).toBe(false);
  });
});

describe('LatestPluginConditionSchema', () => {
  test('最新バージョンの条件を検証できる', () => {
    expect(LatestPluginConditionSchema.safeParse(validCondition).success).toBe(true);
  });

  test('必須フィールドが欠けている場合は検証に失敗する', () => {
    const { dstAppId, ...incomplete } = validCondition;
    expect(LatestPluginConditionSchema.safeParse(incomplete).success).toBe(false);
  });
});
