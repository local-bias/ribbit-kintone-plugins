import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ColorField, normalizeHexColor } from './index';

function inputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('ColorField', () => {
  it.each([
    [' #ABC ', '#aabbcc'],
    ['#AbC0', '#aabbcc00'],
    ['#123456', '#123456'],
    ['#123456FE', '#123456fe'],
    ['#12345', undefined],
    ['#1234567', undefined],
    ['#fffxyz', undefined],
    ['red', undefined],
  ])('HEX の正規化 %s', (value, expected) => {
    expect(normalizeHexColor(value)).toBe(expected);
  });

  it('ピッカーの RGB 変更時にアルファ値を保持し、外部からの変更と無効化にも追従する', () => {
    const change = vi.fn();
    const field = (value: string, disabled = false) => (
      <ColorField label='文字色' value={value} disabled={disabled} onValueChange={change} />
    );
    const view = renderInShadow(field('#abc8'));
    const [text, picker] = view.shadowRoot.querySelectorAll('input');
    if (!text || !picker) throw new Error('色の入力欄が不足しています');
    expect(text.value).toBe('#abc8');
    expect(picker.value).toBe('#aabbcc');
    expect(picker.getAttribute('aria-label')).toBe('文字色のカラーピッカー');
    act(() => inputValue(picker, '#123456'));
    expect(change).toHaveBeenCalledExactlyOnceWith('#12345688');
    view.rerender(field('#def', true));
    expect(picker.value).toBe('#ddeeff');
    expect(text.disabled && picker.disabled).toBe(true);
    view.unmount();
  });

  it('手入力を妨げず、フォーカスを外したときに未完成の色を知らせる', () => {
    const change = vi.fn();
    const field = (value: string) => (
      <ColorField label='背景' value={value} invalidMessage='色が不正です' onValueChange={change} />
    );
    const view = renderInShadow(field('#abc'));
    const text = view.shadowRoot.querySelector('input');
    if (!text) throw new Error('色の入力欄がありません');
    act(() => text.focus());
    act(() => inputValue(text, '#a'));
    expect(change).toHaveBeenCalledExactlyOnceWith('#a');
    view.rerender(field('#a'));
    expect(text.hasAttribute('aria-invalid')).toBe(false);
    act(() => text.blur());
    expect(text.getAttribute('aria-invalid')).toBe('true');
    expect(view.rootElement.textContent).toContain('色が不正です');
    act(() => text.focus());
    expect(text.getAttribute('aria-invalid')).toBe('true');
    expect(text.getAttribute('aria-describedby')).toBe(`${text.id}-message`);
    act(() => inputValue(text, '#abcd'));
    view.rerender(field('#abcd'));
    expect(text.hasAttribute('aria-invalid')).toBe(false);
    view.unmount();
  });
});
