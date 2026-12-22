import { describe, expect, it } from 'vitest';
import { parseInitialSliderValue, resolveSliderBounds } from '@/lib/slider';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('slider plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(2);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
    expect(config.conditions[0]?.min).toBe(0);
    expect(config.conditions[0]?.max).toBe(100);
  });

  it('V1 設定を V2 へマイグレーションできる', () => {
    const v1: AnyPluginConfig = {
      version: 1,
      conditions: [{ field: 'score', usesStep: true, step: 5, min: 0, max: 50 }],
    };
    const migrated = migrateConfig(v1);
    expect(migrated.version).toBe(2);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.field).toBe('score');
    expect(migrated.conditions[0]?.usesStep).toBe(true);
    expect(migrated.conditions[0]?.step).toBe(5);
  });

  it('最新バージョン（V2）の設定をそのまま復元できる', () => {
    const condition = { ...getNewCondition(), field: 'progress', min: 10, max: 90 };
    const migrated = migrateConfig({ version: 2, conditions: [condition] });
    expect(migrated.conditions[0]).toEqual(condition);
  });
});

describe('slider helpers', () => {
  it('resolveSliderBounds が範囲・ステップ・目盛りを安全に解決する', () => {
    const withStep = resolveSliderBounds({ min: 0, max: 100, usesStep: true, step: 25 });
    expect(withStep.min).toBe(0);
    expect(withStep.max).toBe(100);
    expect(withStep.step).toBe(25);
    expect(withStep.marks?.map((m) => m.value)).toEqual([0, 25, 50, 75, 100]);

    const invalidMax = resolveSliderBounds({ min: 50, max: 10, usesStep: true, step: 0 });
    expect(invalidMax.min).toBe(50);
    expect(invalidMax.max).toBe(50);
    expect(invalidMax.step).toBe(1);
  });

  it('parseInitialSliderValue が数値・文字列・空文字を範囲内に丸める', () => {
    expect(parseInitialSliderValue('42', 0, 100)).toBe(42);
    expect(parseInitialSliderValue('150', 0, 100)).toBe(100);
    expect(parseInitialSliderValue('-10', 0, 100)).toBe(0);
    expect(parseInitialSliderValue('', 10, 100)).toBe(10);
    expect(parseInitialSliderValue(undefined, 10, 100)).toBe(10);
  });
});
