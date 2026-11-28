import { describe, expect, test } from 'vitest';
import type { PluginExtractedInput } from '@/schema/plugin-config';
import { resolveExtractedInputDefaultValue } from './extracted-input-default';

const buildInput = (overrides: Partial<PluginExtractedInput>): PluginExtractedInput => ({
  type: 'text',
  fieldCode: 'field',
  defaultValueType: 'none',
  defaultStaticValue: '',
  defaultStaticValues: [],
  defaultRelativeAmount: 0,
  defaultRelativeUnit: 'month',
  joinConditionId: null,
  ...overrides,
});

describe('resolveExtractedInputDefaultValue', () => {
  describe('defaultValueType が none の場合', () => {
    test('multi-select 以外は空文字を返す', () => {
      expect(resolveExtractedInputDefaultValue(buildInput({ type: 'text' }))).toBe('');
      expect(resolveExtractedInputDefaultValue(buildInput({ type: 'year' }))).toBe('');
    });

    test('multi-select は空配列を返す', () => {
      expect(resolveExtractedInputDefaultValue(buildInput({ type: 'multi-select' }))).toEqual([]);
    });
  });

  describe('defaultValueType が static の場合', () => {
    test('単一値タイプは固定文字列を返す', () => {
      const input = buildInput({
        type: 'year',
        defaultValueType: 'static',
        defaultStaticValue: '2026',
      });
      expect(resolveExtractedInputDefaultValue(input)).toBe('2026');
    });

    test('multi-select は固定配列のコピーを返す', () => {
      const values = ['A', 'B'];
      const input = buildInput({
        type: 'multi-select',
        defaultValueType: 'static',
        defaultStaticValues: values,
      });
      const result = resolveExtractedInputDefaultValue(input);
      expect(result).toEqual(['A', 'B']);
      // 設定オブジェクトへの参照漏れがないこと
      expect(result).not.toBe(values);
    });
  });

  describe('defaultValueType が relative の場合', () => {
    // 基準日: 2026-03-15
    const now = new Date(2026, 2, 15);

    test('month タイプで先月(-1)を YYYY-MM 形式で返す', () => {
      const input = buildInput({
        type: 'month',
        defaultValueType: 'relative',
        defaultRelativeAmount: -1,
        defaultRelativeUnit: 'month',
      });
      expect(resolveExtractedInputDefaultValue(input, now)).toBe('2026-02');
    });

    test('month タイプで先月をまたぐ場合も月末日に引きずられない', () => {
      // 2026-03-31 の先月は 2026-02 でなければならない（Feb には 31 日が無い）
      const endOfMarch = new Date(2026, 2, 31);
      const input = buildInput({
        type: 'month',
        defaultValueType: 'relative',
        defaultRelativeAmount: -1,
        defaultRelativeUnit: 'month',
      });
      expect(resolveExtractedInputDefaultValue(input, endOfMarch)).toBe('2026-02');
    });

    test('year タイプで当年(0)を YYYY 形式で返す', () => {
      const input = buildInput({
        type: 'year',
        defaultValueType: 'relative',
        defaultRelativeAmount: 0,
        defaultRelativeUnit: 'year',
      });
      expect(resolveExtractedInputDefaultValue(input, now)).toBe('2026');
    });

    test('year タイプで前年(-1)を返す', () => {
      const input = buildInput({
        type: 'year',
        defaultValueType: 'relative',
        defaultRelativeAmount: -1,
        defaultRelativeUnit: 'year',
      });
      expect(resolveExtractedInputDefaultValue(input, now)).toBe('2025');
    });

    test('date タイプで前日(-1)を YYYY-MM-DD 形式で返す', () => {
      const input = buildInput({
        type: 'date',
        defaultValueType: 'relative',
        defaultRelativeAmount: -1,
        defaultRelativeUnit: 'day',
      });
      expect(resolveExtractedInputDefaultValue(input, now)).toBe('2026-03-14');
    });

    test('相対値が無効なテキストタイプでは空値を返す', () => {
      const input = buildInput({
        type: 'text',
        defaultValueType: 'relative',
        defaultRelativeAmount: -1,
        defaultRelativeUnit: 'month',
      });
      expect(resolveExtractedInputDefaultValue(input, now)).toBe('');
    });
  });
});
