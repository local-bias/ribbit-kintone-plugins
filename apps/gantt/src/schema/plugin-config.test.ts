import { describe, expect, test } from 'vitest';
import { type AnyPluginConfig, getNewCondition, migrateConfig } from './plugin-config';

describe('plugin config record create mode', () => {
  test('uses standard mode for newly created conditions', () => {
    expect(getNewCondition().recordCreateMode).toBe('standard');
  });

  test('uses simple mode for migrated conditions', () => {
    const v4Config: AnyPluginConfig = {
      version: 4,
      common: { memo: '' },
      conditions: [
        {
          id: 'condition-1',
          memo: '',
          viewId: '1',
          titleFieldCode: 'title',
          startDateFieldCode: 'start',
          endDateFieldCode: 'end',
          assigneeFieldCode: '',
          categories: [],
          progressFieldCode: '',
          categorySortFieldCode: '',
          defaultScale: 'day',
          tooltipFieldCodes: [],
          dependencyFieldCode: '',
        },
      ],
    };

    expect(migrateConfig(v4Config).conditions[0]?.recordCreateMode).toBe('simple');
  });
});
