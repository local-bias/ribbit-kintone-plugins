import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { getSortedOptions, setFieldDisabled, setFieldError, setFieldLookup } from './kintone-field';

describe('getSortedOptions', () => {
  it('index の数値昇順でオプションを並び替える', () => {
    const result = getSortedOptions({
      c: { label: 'C', index: '10' },
      a: { label: 'A', index: '2' },
      b: { label: 'B', index: '0' },
    });
    expect(result).toEqual([
      { label: 'B', index: '0' },
      { label: 'A', index: '2' },
      { label: 'C', index: '10' },
    ]);
  });

  it('index が数値でない要素は末尾へ寄せ、正常な数値要素同士の並び順を壊さない', () => {
    const result = getSortedOptions({
      c: { label: 'C', index: '10' },
      invalid: { label: 'Invalid', index: 'invalid' },
      a: { label: 'A', index: '2' },
      b: { label: 'B', index: '1' },
    });
    expect(result).toEqual([
      { label: 'B', index: '1' },
      { label: 'A', index: '2' },
      { label: 'C', index: '10' },
      { label: 'Invalid', index: 'invalid' },
    ]);
  });
});

describe('kintone-field event helpers', () => {
  it('setFieldDisabled は disabled を設定し、undefined の場合は安全に無視する', () => {
    const field: kintoneAPI.Field = { type: 'SINGLE_LINE_TEXT', value: 'hello' };
    setFieldDisabled(field, true);
    expect((field as { disabled?: boolean }).disabled).toBe(true);
    setFieldDisabled(field, false);
    expect((field as { disabled?: boolean }).disabled).toBe(false);
    expect(() => setFieldDisabled(undefined, true)).not.toThrow();
  });

  it('setFieldError は error を設定・解除し、undefined の場合は安全に無視する', () => {
    const field: kintoneAPI.Field = { type: 'SINGLE_LINE_TEXT', value: '' };
    setFieldError(field, '必須です');
    expect((field as { error?: string | null }).error).toBe('必須です');
    setFieldError(field, null);
    expect((field as { error?: string | null }).error).toBeNull();
    expect(() => setFieldError(undefined, 'error')).not.toThrow();
  });

  it('setFieldLookup は lookup に boolean / CLEAR を設定し、undefined の場合は安全に無視する', () => {
    const field: kintoneAPI.Field = { type: 'SINGLE_LINE_TEXT', value: 'code' };
    setFieldLookup(field, true);
    expect((field as { lookup?: boolean | 'CLEAR' }).lookup).toBe(true);
    setFieldLookup(field, 'CLEAR');
    expect((field as { lookup?: boolean | 'CLEAR' }).lookup).toBe('CLEAR');
    expect(() => setFieldLookup(undefined, true)).not.toThrow();
  });
});
