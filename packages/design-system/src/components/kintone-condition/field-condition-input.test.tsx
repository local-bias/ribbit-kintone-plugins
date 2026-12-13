import { renderInShadow } from '@repo/shadow-dom/testing';
import { act, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FieldConditionInput } from './field-condition-input';
import type { FieldConditionValue, KintoneConditionFieldLike } from './types';

const sampleFields: KintoneConditionFieldLike[] = [
  { code: 'title', label: '件名', type: 'SINGLE_LINE_TEXT' },
  { code: 'due', label: '期限日', type: 'DATE' },
  {
    code: 'status_select',
    label: '区分',
    type: 'DROP_DOWN',
    options: {
      通常: { label: '通常', index: '0' },
      特急: { label: '特急', index: '1' },
    },
  },
  {
    code: 'items',
    label: '明細',
    type: 'SUBTABLE',
    fields: {
      row_date: { code: 'row_date', label: '納期', type: 'DATE' },
    },
  },
];

describe('FieldConditionInput (Shadow Root)', () => {
  it('フィールド種別に応じて条件演算子と値入力欄を切り替える', () => {
    const onChange = vi.fn();

    function Wrapper() {
      const [val, setVal] = useState<FieldConditionValue>({
        fieldCode: 'due',
        conditionType: 'always',
      });
      return (
        <FieldConditionInput
          fields={sampleFields}
          value={val}
          onChange={(next) => {
            setVal(next);
            onChange(next);
          }}
        />
      );
    }

    const view = renderInShadow(<Wrapper />);
    const conditionSelect = view.shadowRoot.querySelector('select') as HTMLSelectElement;
    const optionValues = Array.from(conditionSelect.options).map((o) => o.value);

    // DATE フィールド向け条件のみ提示される
    expect(optionValues).toContain('dateEqual');
    expect(optionValues).toContain('dateAfterOrEqual');
    expect(optionValues).not.toContain('includes');

    // dateAfterOrEqual に変更すると日付指定方法セレクトと日付入力が現れる
    act(() => {
      conditionSelect.value = 'dateAfterOrEqual';
      conditionSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith({
      fieldCode: 'due',
      subtableCode: undefined,
      conditionType: 'dateAfterOrEqual',
      dateValueType: 'fixed',
      dateValue: '',
      dateRelativeValue: '0',
      dateRelativeUnit: 'day',
      datePreset: 'today',
    });

    const dateInput = view.shadowRoot.querySelector('input[type="date"]');
    expect(dateInput).not.toBeNull();

    view.unmount();
  });

  it('SUBTABLE 内フィールドを選択すると subtableCode が付与され、サブテーブル用の演算子になる', () => {
    const onChange = vi.fn();

    const view = renderInShadow(
      <FieldConditionInput
        fields={sampleFields}
        value={{ fieldCode: '', conditionType: 'always' }}
        onChange={onChange}
      />
    );

    const comboboxInput = view.shadowRoot.querySelector(
      'input[role="combobox"]'
    ) as HTMLInputElement;
    act(() => {
      comboboxInput.focus();
    });

    const options = Array.from(view.shadowRoot.querySelectorAll('[role="option"]'));
    const subtableOption = options.find((el) => el.textContent?.includes('row_date'));
    expect(subtableOption).toBeTruthy();

    act(() => {
      (subtableOption as HTMLElement).click();
    });

    expect(onChange).toHaveBeenLastCalledWith({
      fieldCode: 'row_date',
      subtableCode: 'items',
      conditionType: 'always',
    });

    view.unmount();
  });

  it('選択系フィールドで selectIncludes を選ぶと選択肢チップ入力が表示される', () => {
    const view = renderInShadow(
      <FieldConditionInput
        fields={sampleFields}
        value={{
          fieldCode: 'status_select',
          conditionType: 'selectIncludes',
          conditionValue: '特急',
        }}
        onChange={() => {}}
      />
    );

    expect(view.shadowRoot.textContent).toContain('特急');
    view.unmount();
  });

  it('フォームから削除されたフィールドでも保存済みの conditionType が選択表示として維持され、重複行は正規化される', () => {
    const view = renderInShadow(
      <FieldConditionInput
        fields={sampleFields}
        lang='fr'
        value={{
          fieldCode: 'deleted_date_field',
          conditionType: 'dateEqual',
          dateValueType: 'fixed',
          dateValue: '2026-06-15',
          dateRelativeValue: '0',
          dateRelativeUnit: 'day',
          datePreset: 'today',
        }}
        onChange={() => {}}
      />
    );

    const conditionSelect = view.shadowRoot.querySelector('select') as HTMLSelectElement;
    expect(conditionSelect.value).toBe('dateEqual');
    // 未対応言語は ja にフォールバックするためラベルも日本語で一貫する
    expect(view.shadowRoot.textContent).toContain('評価対象フィールド');
    view.unmount();

    const selectView = renderInShadow(
      <FieldConditionInput
        fields={sampleFields}
        value={{
          fieldCode: 'status_select',
          conditionType: 'selectIncludes',
          conditionValue: '特急\n 特急 \n通常\n',
        }}
        onChange={() => {}}
      />
    );
    const removeButtons = selectView.shadowRoot.querySelectorAll('button[aria-label$="を削除"]');
    expect(removeButtons).toHaveLength(2);
    selectView.unmount();
  });
});
