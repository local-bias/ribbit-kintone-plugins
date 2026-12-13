import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, test } from 'vitest';
import { createTestCommonConfig } from '@/test/fixtures';
import template from '../../docs/templates/asset-app.json';
import { withConversationFields } from './conversation-fields';
import {
  CHOICE_VALUE_MAPPINGS,
  FIELD_MAPPINGS,
  filterFieldsByTypes,
  findUpdatedTimeFieldCode,
  getDefaultSelectedOptions,
  getFieldOptions,
  validateMappings,
} from './field-mapping';
import { createCommonConfig, isUsableConfig } from './plugin';

const field = (properties: Record<string, unknown>) =>
  properties as unknown as kintoneAPI.FieldProperty;

describe('FIELD_MAPPINGS / CHOICE_VALUE_MAPPINGS', () => {
  test('設定の全てのフィールドコードと選択肢の値を網羅する', () => {
    const keys = Object.keys(createCommonConfig());
    expect(FIELD_MAPPINGS.map((mapping) => mapping.key).toSorted()).toEqual(
      keys.filter((key) => key.endsWith('FieldCode')).toSorted()
    );
    expect(CHOICE_VALUE_MAPPINGS.map((mapping) => mapping.key).toSorted()).toEqual(
      keys.filter((key) => key.endsWith('Value')).toSorted()
    );
  });
});

describe('filterFieldsByTypes', () => {
  test('型が合うフィールドだけを返す', () => {
    const fields = [
      field({ code: 'a', type: 'NUMBER' }),
      field({ code: 'b', type: 'SINGLE_LINE_TEXT' }),
      field({ code: 'c', type: 'NUMBER' }),
    ];
    expect(filterFieldsByTypes(fields, ['NUMBER']).map((f) => f.code)).toEqual(['a', 'c']);
  });
});

describe('getFieldOptions', () => {
  test('選択肢を表示順で返す', () => {
    expect(
      getFieldOptions(
        field({
          type: 'DROP_DOWN',
          options: {
            CSS: { label: 'CSS', index: '1' },
            JavaScript: { label: 'JavaScript', index: '0' },
          },
        })
      )
    ).toEqual(['JavaScript', 'CSS']);
  });

  test('選択肢の無いフィールド・未選択は空配列', () => {
    expect(getFieldOptions(field({ type: 'NUMBER' }))).toEqual([]);
    expect(getFieldOptions(undefined)).toEqual([]);
  });
});

describe('getDefaultSelectedOptions', () => {
  test('チェックボックスの初期値を返す', () => {
    expect(
      getDefaultSelectedOptions(field({ type: 'CHECK_BOX', defaultValue: ['更新(PUT)'] }))
    ).toEqual(['更新(PUT)']);
    expect(getDefaultSelectedOptions(field({ type: 'DROP_DOWN', defaultValue: 'x' }))).toEqual([]);
  });
});

describe('findUpdatedTimeFieldCode', () => {
  test('更新日時フィールドのコードを返す。無ければ空文字', () => {
    expect(
      findUpdatedTimeFieldCode([
        { type: 'SINGLE_LINE_TEXT', code: 'title' },
        { type: 'UPDATED_TIME', code: '更新日時' },
      ] as never)
    ).toBe('更新日時');
    expect(findUpdatedTimeFieldCode([])).toBe('');
  });
});

test('管理アプリの雛形は全項目と既定の選択肢に対応し、無効・自分だけ・権限なしで始まる', () => {
  const fields = [...Object.values(template.properties), { code: '作成者', type: 'CREATOR' }].map(
    field
  );
  const common = createTestCommonConfig({
    conversationFieldCode: 'conversation',
    modelFieldCode: 'model',
  });
  expect(validateMappings(common, fields)).toBeNull();
  expect(template.properties.status.defaultValue).toBe(common.statusDisabledValue);
  expect(template.properties.scope.defaultValue).toBe(common.scopePrivateValue);
  expect(template.properties.permissions.defaultValue).toEqual([]);
  expect(
    validateMappings({ ...common, scopePublicValue: common.scopePrivateValue }, fields)?.reason
  ).toBe('ambiguous');
  expect(validateMappings({ ...common, conversationFieldCode: 'code' }, fields)?.reason).toBe(
    'reserved'
  );
  expect(validateMappings({ ...common, ownerFieldCode: 'title' }, fields)?.reason).toBe('field');
  expect(validateMappings({ ...common, kindJsValue: 'missing' }, fields)?.reason).toBe('choice');
});

test('旧ログを一覧やコードへ流用する設定は、保存時にも起動時にも拒否する', () => {
  const fields = [...Object.values(template.properties), { code: '作成者', type: 'CREATOR' }].map(
    field
  );
  const original = createTestCommonConfig({
    savesConversation: true,
    conversationFieldCode: 'conversation',
  });
  for (const key of ['descriptionFieldCode', 'codeFieldCode', 'externalUrlsFieldCode']) {
    const config = withConversationFields(
      original,
      createTestCommonConfig({ [key]: 'conversation' })
    );
    expect(validateMappings(config, fields)?.reason).toBe('reserved');
    expect(isUsableConfig(config)).toBe(false);
    expect(isUsableConfig({ ...config, assetAppId: '123' })).toBe(true);
  }
  expect(validateMappings({ ...original, descriptionFieldCode: 'code' }, fields)?.reason).toBe(
    'duplicate'
  );
});
