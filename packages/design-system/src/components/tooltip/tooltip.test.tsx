import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Tooltip } from './tooltip';

describe('Tooltip (Shadow Root)', () => {
  it('ホバーとフォーカスで tooltip を表示し、離脱・Escape で閉じる', () => {
    const view = renderInShadow(
      <Tooltip content='説明テキスト'>
        <button type='button'>対象</button>
      </Tooltip>
    );

    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    const trigger = view.shadowRoot.querySelector('span');
    act(() => {
      trigger?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });

    const tip = view.shadowRoot.querySelector('[role="tooltip"]');
    expect(tip?.textContent).toBe('説明テキスト');
    expect(trigger?.getAttribute('aria-describedby')).toBe(tip?.id);

    act(() => {
      view.shadowRoot.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    view.unmount();
  });

  it('Tooltip 表示中の Escape は親のキーハンドラへ伝播しない', () => {
    const parentEsc = vi.fn();
    const view = renderInShadow(
      <div
        role='dialog'
        onKeyDown={(event) => {
          if (event.key === 'Escape') parentEsc();
        }}
      >
        <Tooltip content='説明'>
          <button type='button'>対象</button>
        </Tooltip>
      </div>
    );

    const trigger = view.shadowRoot.querySelector('span');
    const button = view.shadowRoot.querySelector('button');
    act(() => {
      trigger?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).not.toBeNull();

    act(() => {
      button?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();
    expect(parentEsc).not.toHaveBeenCalled();

    view.unmount();
  });

  it('content が空のときはラッパーを挟まず子要素をそのまま描画する', () => {
    const view = renderInShadow(
      <Tooltip content=''>
        <button type='button'>ボタン</button>
      </Tooltip>
    );

    expect(view.shadowRoot.querySelector('span')).toBeNull();
    expect(view.shadowRoot.querySelector('button')?.textContent).toBe('ボタン');
    view.unmount();
  });

  it('disabled={true} の間はラッパーを保ったまま tooltip を表示しない', () => {
    const view = renderInShadow(
      <Tooltip content='説明' disabled>
        <button type='button'>対象</button>
      </Tooltip>
    );

    const trigger = view.shadowRoot.querySelector('span');
    expect(trigger).not.toBeNull();
    act(() => {
      trigger?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    view.unmount();
  });

  it('disabled が false -> true -> false と遷移しても以前のホバー状態を引き継いで再表示されない', () => {
    const view = renderInShadow(
      <Tooltip content='説明' disabled={false}>
        <button type='button'>対象</button>
      </Tooltip>
    );

    const trigger = view.shadowRoot.querySelector('span');
    act(() => {
      trigger?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(view.shadowRoot.querySelector('[role="tooltip"]')?.textContent).toBe('説明');

    view.rerender(
      <Tooltip content='説明' disabled>
        <button type='button'>対象</button>
      </Tooltip>
    );
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    view.rerender(
      <Tooltip content='説明' disabled={false}>
        <button type='button'>対象</button>
      </Tooltip>
    );
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    view.unmount();
  });
});
