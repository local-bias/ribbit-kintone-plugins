import { describe, expect, it } from 'vitest';
import {
  createConfig,
  getDailyApiLimitForCourse,
  migrateConfig,
  shouldShowButtonForView,
} from './plugin-config';

describe('plugin-config schema', () => {
  it('初期設定が有効な V1 構造を生成する', () => {
    const config = createConfig();
    expect(config.version).toBe(1);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.viewScope).toBe('all');
    expect(config.conditions[0]?.apiCourse).toBe('standard');
    expect(config.conditions[0]?.defaultMaxDepth).toBe(3);
    expect(config.conditions[0]?.defaultMaxApps).toBe(20);
    expect(config.conditions[0]?.defaultIncludeAttachments).toBe(true);
  });

  it('migrateConfig が有効な設定をそのまま通し、壊れた設定は既定値へフォールバックする', () => {
    const config = createConfig();
    config.conditions[0]!.apiCourse = 'wide';
    expect(migrateConfig(config)).toEqual(config);

    const fallback = migrateConfig({ version: 1, conditions: [] } as never);
    expect(fallback.conditions).toHaveLength(1);
  });

  it('コース別の API 上限値と一覧表示判定が正しく動作する', () => {
    expect(getDailyApiLimitForCourse('standard')).toBe(10_000);
    expect(getDailyApiLimitForCourse('wide')).toBe(100_000);

    const condition = createConfig().conditions[0]!;
    expect(shouldShowButtonForView(condition, 20)).toBe(true);

    condition.viewScope = 'selected';
    condition.targetViewIds = ['100', '200'];
    expect(shouldShowButtonForView(condition, 100)).toBe(true);
    expect(shouldShowButtonForView(condition, 300)).toBe(false);
  });
});
