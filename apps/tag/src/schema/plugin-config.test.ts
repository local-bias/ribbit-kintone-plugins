import { describe, expect, it } from 'vitest';
import { createConfig, migrateConfig } from './plugin-config';

describe('tag schema plugin-config', () => {
  it('createConfig が version: 3 の既定設定を返す', () => {
    const config = createConfig();
    expect(config.version).toBe(3);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.enableSuggestion).toBe(true);
  });

  it('migrateConfig が V1 → V2 → V3 を段階変換する', () => {
    const migratedFromV1 = migrateConfig({
      version: 1,
      conditions: [
        {
          targetViewId: 'v1',
          targetField: 'tags',
          configField: 'config',
          hideConfigField: true,
          wordCloudViewId: 'wc1',
        },
      ],
    });
    expect(migratedFromV1.version).toBe(3);
    expect(migratedFromV1.conditions[0]?.id).toBeTruthy();
    expect(migratedFromV1.conditions[0]?.enableSuggestion).toBe(true);
    expect(migratedFromV1.conditions[0]?.targetField).toBe('tags');

    const migratedFromV2 = migrateConfig({
      version: 2,
      conditions: [
        {
          id: 'existing-id',
          targetViewId: 'v2',
          targetField: 'tags2',
          configField: 'config2',
          hideConfigField: false,
          wordCloudViewId: 'wc2',
        },
      ],
    });
    expect(migratedFromV2.version).toBe(3);
    expect(migratedFromV2.conditions[0]?.id).toBe('existing-id');
    expect(migratedFromV2.conditions[0]?.enableSuggestion).toBe(true);
  });
});
