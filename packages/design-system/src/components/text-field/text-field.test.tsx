import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TextareaField, TextField } from './text-field';

describe('TextField & TextareaField (Shadow Root)', () => {
  it('label と input が Shadow Root 内で正しく紐づき、値あり時に data-shrink が設定される', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <TextField
        label='ボタンラベル'
        value='アーカイブを出力'
        helperText='一覧画面に表示される名称'
        onChange={onChange}
      />
    );

    const input = view.shadowRoot.querySelector('input');
    const label = view.shadowRoot.querySelector('label');
    const wrapper = view.shadowRoot.querySelector('.rb-outlined');

    expect(input?.id).toBeTruthy();
    expect(label?.getAttribute('for')).toBe(input?.id);
    expect(wrapper?.getAttribute('data-shrink')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe(`${input?.id}-message`);

    view.unmount();
  });

  it('エラー時は aria-invalid="true" とエラーメッセージを表示する', () => {
    const view = renderInShadow(
      <TextField
        label='フィールドコード'
        value='bad!'
        error='半角英数字のみ指定できます'
        onChange={() => {}}
      />
    );

    const input = view.shadowRoot.querySelector('input');
    const wrapper = view.shadowRoot.querySelector('.rb-outlined');
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(wrapper?.getAttribute('data-invalid')).toBe('true');
    expect(view.shadowRoot.textContent).toContain('半角英数字のみ指定できます');

    view.unmount();
  });

  it('TextareaField も Shadow Root 内でラベルと関連付けられる', () => {
    const view = renderInShadow(<TextareaField label='クエリ条件' value='' onChange={() => {}} />);
    const textarea = view.shadowRoot.querySelector('textarea');
    const label = view.shadowRoot.querySelector('label');
    expect(label?.getAttribute('for')).toBe(textarea?.id);

    act(() => {
      textarea?.focus();
    });
    expect(view.shadowRoot.activeElement).toBe(textarea);
    view.unmount();
  });
});
