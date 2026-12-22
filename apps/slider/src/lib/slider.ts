import type { SliderMark } from '@repo/design-system';
import type { PluginCondition } from '@/schema/plugin-config';

export type SliderBounds = {
  min: number;
  max: number;
  step: number;
  marks?: SliderMark[];
};

const MAX_RENDERED_MARKS = 11;

/**
 * スライダー条件から安全な最小値・最大値・ステップ・目盛りを計算する。
 */
export const resolveSliderBounds = (
  condition: Pick<PluginCondition, 'min' | 'max' | 'usesStep' | 'step'>
): SliderBounds => {
  const min = Number.isFinite(condition.min) ? condition.min : 0;
  const rawMax = Number.isFinite(condition.max) ? condition.max : 100;
  const max = rawMax >= min ? rawMax : min;
  const step =
    condition.usesStep && Number.isFinite(condition.step) && condition.step > 0
      ? condition.step
      : 1;

  let marks: SliderMark[] | undefined;
  if (condition.usesStep && max > min) {
    const count = Math.floor((max - min) / step) + 1;
    if (count >= 2 && count <= MAX_RENDERED_MARKS) {
      marks = Array.from({ length: count }, (_, idx) => {
        const value = Number((min + step * idx).toFixed(6));
        return { value, label: String(value) };
      });
    } else {
      marks = [
        { value: min, label: String(min) },
        { value: max, label: String(max) },
      ];
    }
  }

  return { min, max, step, marks };
};

/**
 * kintone フィールド値からスライダーの初期数値を解決する。
 */
export const parseInitialSliderValue = (rawValue: unknown, min: number, max: number): number => {
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    return Math.min(max, Math.max(min, rawValue));
  }
  if (typeof rawValue === 'string' && rawValue.trim() !== '') {
    const parsed = Number(rawValue);
    if (Number.isFinite(parsed)) {
      return Math.min(max, Math.max(min, parsed));
    }
  }
  return min;
};
