import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Tabs } from './tabs';

describe('Tabs (Shadow Root)', () => {
  const items = [
    { value: 'js' as const, label: 'JavaScript' },
    { value: 'css' as const, label: 'CSS' },
    { value: 'chat' as const, label: 'チャット' },
  ];

  it('クリックで選択タブを切り替え、aria-selected と roving tabIndex を更新する', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <Tabs value='js' onValueChange={onChange} items={items} aria-label='タブ' fullWidth />
    );

    const tabs = view.shadowRoot.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(tabs[0]?.tabIndex).toBe(0);
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('false');
    expect(tabs[1]?.tabIndex).toBe(-1);

    act(() => {
      tabs[1]?.click();
    });
    expect(onChange).toHaveBeenCalledWith('css');

    view.unmount();
  });

  it('ArrowRight / ArrowLeft / Home / End キーでタブを移動できる', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <Tabs value='js' onValueChange={onChange} items={items} aria-label='タブ' />
    );

    const tabs = view.shadowRoot.querySelectorAll<HTMLButtonElement>('[role="tab"]');

    act(() => {
      tabs[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith('css');

    act(() => {
      tabs[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith('chat');

    act(() => {
      tabs[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith('chat');

    act(() => {
      tabs[2]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith('js');

    view.unmount();
  });
});
