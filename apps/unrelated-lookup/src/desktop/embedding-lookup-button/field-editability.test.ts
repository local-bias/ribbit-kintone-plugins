import { describe, expect, test } from 'vitest';
import { applyCopyFieldsEditability } from './field-editability';

describe('applyCopyFieldsEditability', () => {
  test('「編集を禁止する」がオンのコピー先は入力不可にする', () => {
    const fields: Record<string, { value: string; disabled?: boolean }> = {
      name: { value: '' },
    };
    applyCopyFieldsEditability(fields, [{ to: 'name', disabled: true }]);
    expect(fields.name?.disabled).toBe(true);
  });

  test('「編集を禁止する」がオフのコピー先は、他のプラグインが設定した入力不可を上書きしない', () => {
    const fields: Record<string, { value: string; disabled?: boolean }> = {
      name: { value: '', disabled: true },
    };
    applyCopyFieldsEditability(fields, [{ to: 'name', disabled: false }]);
    expect(fields.name?.disabled).toBe(true);
  });

  test('「編集を禁止する」がオフのコピー先に disabled を新たに付けない', () => {
    const fields: Record<string, { value: string; disabled?: boolean }> = {
      name: { value: '' },
    };
    applyCopyFieldsEditability(fields, [{ to: 'name', disabled: false }]);
    expect(fields.name).not.toHaveProperty('disabled');
  });

  test('存在しないフィールドは無視する', () => {
    const fields: Record<string, { value: string; disabled?: boolean }> = {};
    expect(() =>
      applyCopyFieldsEditability(fields, [{ to: 'missing', disabled: true }])
    ).not.toThrow();
  });
});
