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
  it('creates a valid v2 default config with dropdown display mode', () => {
    const config = createConfig();
    assert.equal(config.version, 2);
    assert.equal(config.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(config.conditions.length, 1);
    assert.equal(config.conditions[0]?.label, '');
    assert.equal(isPluginConditionMet(config.conditions[0]), true);
  });

  it('migrates v0 config (no version) to v2', () => {
    const v0: PluginConfigV0 = {
      allRecords: true,
      allFields: true,
      union: true,
      fileNameTemplate: 'sales_{date}',
      sheetName: 'Sales',
      dateAsExcel: true,
    };

    const migrated = migrateConfig(v0 as unknown as AnyPluginConfig);
    assert.equal(migrated.version, 2);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(migrated.conditions.length, 1);
    assert.equal(migrated.conditions[0]?.label, '');
    assert.equal(migrated.conditions[0]?.allRecords, true);
    assert.equal(migrated.conditions[0]?.allFields, true);
    assert.equal(migrated.conditions[0]?.fileNameTemplate, 'sales_{date}');
    assert.equal(migrated.conditions[0]?.sheetName, 'Sales');
    assert.equal(migrated.conditions[0]?.dateAsExcel, true);
  });

  it('migrates v1 config with legacy string[] targetFields to v2', () => {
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
    assert.equal(migrated.version, 2);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(migrated.conditions[0]?.id, 'cond-1');
    assert.equal(migrated.conditions[0]?.label, '');
    assert.deepEqual(
      migrated.conditions[0]?.targetFields.map((f) => f.fieldCode),
      ['field_a', 'field_b']
    );
    assert.equal(isPluginConditionMet(migrated.conditions[0]), true);
  });

  it('preserves v2 config and falls back safely on invalid display mode', () => {
    const valid = createConfig();
    valid.common.multiplePresetDisplayMode = 'buttons';
    const first = valid.conditions[0];
    assert.ok(first);
    first.label = '経理提出用';

    const migrated = migrateConfig(valid);
    assert.equal(migrated.common.multiplePresetDisplayMode, 'buttons');
    assert.equal(migrated.conditions[0]?.label, '経理提出用');

    const malformed = {
      ...valid,
      common: { multiplePresetDisplayMode: 'unknown' },
      conditions: [{ ...getNewCondition(), label: undefined }],
    } as unknown as AnyPluginConfig;

    const normalized = migrateConfig(malformed);
    assert.equal(normalized.common.multiplePresetDisplayMode, 'dropdown');
    assert.equal(normalized.conditions[0]?.label, '');
  });

  it('fills missing condition properties with safe defaults during migration', () => {
    const partial = {
      version: 2,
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
    assert.equal(isPluginConditionMet(cond), true);
  });
});
