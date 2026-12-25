import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SelectField } from './select-field';

describe('SelectField', () => {
  it('options 配列を描画し、label 紐づけと onChange を処理する', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <SelectField
        label='ステータス'
        value='open'
        onChange={onChange}
        size='sm'
        width='sm'
        helperText='選択してください'
        options={[
          { value: 'open', label: '進行中' },
          { value: 'closed', label: '完了', disabled: true },
        ]}
      />
    );
    const select = view.shadowRoot.querySelector('select') as HTMLSelectElement;
    const label = view.shadowRoot.querySelector('label') as HTMLLabelElement;
    expect(label.getAttribute('for')).toBe(select.id);
    expect(select.options).toHaveLength(2);
    expect(select.options[1]?.disabled).toBe(true);
    expect(view.shadowRoot.querySelector('.rb-outlined')?.getAttribute('data-size')).toBe('sm');
    expect(select.getAttribute('aria-describedby')).toBe(`${select.id}-message`);
    expect(view.shadowRoot.textContent).toContain('選択してください');

    act(() => {
      select.value = 'closed';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('children（optgroup）と error 表示優先・aria-invalid を処理する', () => {
    const view = renderInShadow(
      <SelectField label='分類' helperText='ヘルプ' error='必須です'>
        <optgroup label='グループA'>
          <option value='1'>項目1</option>
        </optgroup>
      </SelectField>
    );
    const select = view.shadowRoot.querySelector('select') as HTMLSelectElement;
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(view.shadowRoot.querySelector('.rb-outlined')?.getAttribute('data-invalid')).toBe(
      'true'
    );
    expect(view.shadowRoot.querySelector('optgroup')?.getAttribute('label')).toBe('グループA');
    expect(view.shadowRoot.textContent).toContain('必須です');
    expect(view.shadowRoot.textContent).not.toContain('ヘルプ');
    view.unmount();
  });
});
