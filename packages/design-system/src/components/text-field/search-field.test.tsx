import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearchField } from './search-field';

function inputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('SearchField', () => {
  it('入力・クリアボタン・Escape キーで値を更新できる', () => {
    const onValueChange = vi.fn();
    const view = renderInShadow(
      <SearchField value='' onValueChange={onValueChange} placeholder='カードを検索' />
    );

    const input = view.shadowRoot.querySelector('input');
    if (!input) throw new Error('検索入力欄がありません');
    expect(input.getAttribute('aria-label')).toBe('カードを検索');
    expect(view.shadowRoot.querySelector('button[aria-label="検索をクリア"]')).toBeNull();

    act(() => inputValue(input, '重要'));
    expect(onValueChange).toHaveBeenCalledWith('重要');

    view.rerender(
      <SearchField value='重要' onValueChange={onValueChange} placeholder='カードを検索' />
    );

    const clearBtn = view.shadowRoot.querySelector(
      'button[aria-label="検索をクリア"]'
    ) as HTMLButtonElement | null;
    expect(clearBtn).not.toBeNull();
    act(() => clearBtn?.click());
    expect(onValueChange).toHaveBeenLastCalledWith('');

    onValueChange.mockClear();
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onValueChange).toHaveBeenCalledWith('');

    view.unmount();
  });

  it('disabled 時は入力不可になりクリアボタンを表示しない', () => {
    const view = renderInShadow(<SearchField value='検索語' onValueChange={vi.fn()} disabled />);
    const input = view.shadowRoot.querySelector('input');
    expect(input?.disabled).toBe(true);
    expect(view.shadowRoot.querySelector('button')).toBeNull();
    view.unmount();
  });
});
