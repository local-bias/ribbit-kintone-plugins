import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AnyPluginConfig, PluginConfigV0 } from '@/schema/plugin-config';
import {
  createConfig,
  getNewCondition,
  isPluginConditionMet,
  migrateConfig,
} from './plugin-config';

describe('plugin-config', () => {
  it('creates a valid v3 default config with dropdown display mode and sheet split disabled', () => {
    const config = createConfig();
    assert.equal(config.version, 3);
    assert.equal(config.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(config.conditions.length, 1);
    assert.equal(config.conditions[0]?.label, '');
    assert.equal(config.conditions[0]?.sheetSplitEnabled, false);
    assert.equal(config.conditions[0]?.sheetSplitFieldCode, '');
    assert.equal(config.conditions[0]?.sheetSplitDateUnit, 'yearMonth');
    assert.equal(config.conditions[0]?.sheetSplitMultiValueMode, 'split');
    assert.equal(config.conditions[0]?.sheetSplitSortOrder, 'asc');
    assert.equal(config.conditions[0]?.sheetSplitEmptyLabel, '未設定');
    assert.equal(config.conditions[0]?.sheetSplitIncludeAllSheet, false);
    assert.equal(isPluginConditionMet(config.conditions[0]), true);
  });

  it('migrates v0 config (no version) to v3', () => {
    const v0: PluginConfigV0 = {
      allRecords: true,
      allFields: true,
      union: true,
      fileNameTemplate: 'sales_{date}',
      sheetName: 'Sales',
      dateAsExcel: true,
    };

    const migrated = migrateConfig(v0 as unknown as AnyPluginConfig);
    assert.equal(migrated.version, 3);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(migrated.conditions.length, 1);
    assert.equal(migrated.conditions[0]?.label, '');
    assert.equal(migrated.conditions[0]?.allRecords, true);
    assert.equal(migrated.conditions[0]?.allFields, true);
    assert.equal(migrated.conditions[0]?.fileNameTemplate, 'sales_{date}');
    assert.equal(migrated.conditions[0]?.sheetName, 'Sales');
    assert.equal(migrated.conditions[0]?.dateAsExcel, true);
    assert.equal(migrated.conditions[0]?.sheetSplitEnabled, false);
  });

  it('migrates v1 config with legacy string[] targetFields to v3', () => {
    const v1 = {
      version: 1,
      common: {},
      conditions: [
        {
          id: 'cond-1',
          allRecords: false,
          allFields: false,
          union: true,
          fileNameTemplate: '{appName}',
          sheetName: 'SheetA',
          dateAsExcel: false,
          targetViewsEnabled: true,
          targetViews: ['20'],
          targetFieldsEnabled: true,
          targetFields: ['field_a', 'field_b'],
        },
      ],
    } as unknown as AnyPluginConfig;

    const migrated = migrateConfig(v1);
    assert.equal(migrated.version, 3);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(migrated.conditions[0]?.id, 'cond-1');
    assert.equal(migrated.conditions[0]?.label, '');
    assert.equal(migrated.conditions[0]?.sheetSplitEnabled, false);
    assert.deepEqual(
      migrated.conditions[0]?.targetFields.map((f) => f.fieldCode),
      ['field_a', 'field_b']
    );
    assert.equal(isPluginConditionMet(migrated.conditions[0]), true);
  });

  it('migrates v2 config to v3 with safe sheet split defaults', () => {
    const v2 = {
      version: 2,
      common: {
        multiplePresetDisplayMode: 'buttons',
      },
      conditions: [
        {
          id: 'cond-v2',
          label: '営業向け',
          allRecords: true,
          allFields: false,
          union: false,
          fileNameTemplate: '{appName}_{date}',
          sheetName: '{appName}',
          dateAsExcel: true,
          targetViewsEnabled: false,
          targetViews: [],
          targetFieldsEnabled: false,
          targetFields: [],
        },
      ],
    } as unknown as AnyPluginConfig;

    const migrated = migrateConfig(v2);
    assert.equal(migrated.version, 3);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'buttons');
    const cond = migrated.conditions[0];
    assert.ok(cond);
    assert.equal(cond.id, 'cond-v2');
    assert.equal(cond.label, '営業向け');
    assert.equal(cond.sheetSplitEnabled, false);
    assert.equal(cond.sheetSplitFieldCode, '');
    assert.equal(cond.sheetSplitDateUnit, 'yearMonth');
    assert.equal(cond.sheetSplitMultiValueMode, 'split');
    assert.equal(cond.sheetSplitSortOrder, 'asc');
    assert.equal(cond.sheetSplitEmptyLabel, '未設定');
    assert.equal(cond.sheetSplitIncludeAllSheet, false);
    assert.equal(isPluginConditionMet(cond), true);
  });

  it('preserves v3 config and falls back safely on invalid enum values', () => {
    const valid = createConfig();
    valid.common.multiplePresetDisplayMode = 'buttons';
    const first = valid.conditions[0];
    assert.ok(first);
    first.label = '経理提出用';
    first.sheetSplitEnabled = true;
    first.sheetSplitFieldCode = '担当者';
    first.sheetSplitDateUnit = 'year';
    first.sheetSplitMultiValueMode = 'join';
    first.sheetSplitSortOrder = 'desc';
    first.sheetSplitEmptyLabel = '担当なし';
    first.sheetSplitIncludeAllSheet = true;

    const migrated = migrateConfig(valid);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'buttons');
    assert.equal(migrated.conditions[0]?.label, '経理提出用');
    assert.equal(migrated.conditions[0]?.sheetSplitEnabled, true);
    assert.equal(migrated.conditions[0]?.sheetSplitFieldCode, '担当者');
    assert.equal(migrated.conditions[0]?.sheetSplitDateUnit, 'year');
    assert.equal(migrated.conditions[0]?.sheetSplitMultiValueMode, 'join');
    assert.equal(migrated.conditions[0]?.sheetSplitSortOrder, 'desc');
    assert.equal(migrated.conditions[0]?.sheetSplitEmptyLabel, '担当なし');
    assert.equal(migrated.conditions[0]?.sheetSplitIncludeAllSheet, true);

    const malformed = {
      ...valid,
      common: { multiplePresetDisplayMode: 'unknown' },
      conditions: [
        {
          ...getNewCondition(),
          label: undefined,
          sheetSplitDateUnit: 'weekly',
          sheetSplitMultiValueMode: 'invalid',
          sheetSplitSortOrder: 'random',
        },
      ],
    } as unknown as AnyPluginConfig;

    const normalized = migrateConfig(malformed);
    assert.equal(normalized.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(normalized.conditions[0]?.label, '');
    assert.equal(normalized.conditions[0]?.sheetSplitDateUnit, 'yearMonth');
    assert.equal(normalized.conditions[0]?.sheetSplitMultiValueMode, 'split');
    assert.equal(normalized.conditions[0]?.sheetSplitSortOrder, 'asc');
  });

  it('fills missing condition properties with safe defaults during migration', () => {
    const partial = {
      version: 3,
      common: {},
      conditions: [{ id: 'partial-1' }],
    } as unknown as AnyPluginConfig;

    const normalized = migrateConfig(partial);
    const cond = normalized.conditions[0];
    assert.ok(cond);
    assert.equal(cond.id, 'partial-1');
    assert.equal(cond.label, '');
    assert.equal(cond.fileNameTemplate, '{appName}_{date}_{time}');
    assert.equal(cond.sheetName, '{appName}');
    assert.deepEqual(cond.targetViews, []);
    assert.deepEqual(cond.targetFields, []);
    assert.equal(cond.sheetSplitEnabled, false);
    assert.equal(cond.sheetSplitFieldCode, '');
    assert.equal(cond.sheetSplitDateUnit, 'yearMonth');
    assert.equal(cond.sheetSplitMultiValueMode, 'split');
    assert.equal(cond.sheetSplitSortOrder, 'asc');
    assert.equal(cond.sheetSplitEmptyLabel, '未設定');
    assert.equal(cond.sheetSplitIncludeAllSheet, false);
    assert.equal(isPluginConditionMet(cond), true);
  });
});
