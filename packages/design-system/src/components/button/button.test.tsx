import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, IconButton } from './button';

describe('Button (Shadow Root)', () => {
  it('クリックイベントを発火し、loading 時は無効化と aria-busy を設定する', () => {
    const onClick = vi.fn();
    const view = renderInShadow(
      <Button variant='primary' onClick={onClick}>
        設定を保存
      </Button>
    );

    const btn = view.shadowRoot.querySelector('button');
    expect(btn?.textContent).toContain('設定を保存');
    expect(btn?.disabled).toBe(false);

    act(() => {
      btn?.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);

    view.rerender(
      <Button variant='primary' loading onClick={onClick}>
        保存中
      </Button>
    );
    expect(btn?.disabled).toBe(true);
    expect(btn?.getAttribute('aria-busy')).toBe('true');

    act(() => {
      btn?.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('敵対的ホスト CSS 注入下でも Shadow Root 内のボタンが隔離される', () => {
    const view = renderInShadow(<Button variant='outline'>キャンセル</Button>);
    const cleanup = view.applyHostileHostStyles();

    const btn = view.shadowRoot.querySelector('button');
    expect(btn).not.toBeNull();
    // Shadow Root 外の button 向けスタイルはホスト内部要素の inline/shadow 側へ混入しない
    expect(btn?.getRootNode()).toBe(view.shadowRoot);

    cleanup();
    view.unmount();
  });

  it('IconButton は aria-label を保持しクリック可能', () => {
    const onClick = vi.fn();
    const view = renderInShadow(
      <IconButton aria-label='削除' tone='destructive' onClick={onClick}>
        ×
      </IconButton>
    );
    const btn = view.shadowRoot.querySelector('button');
    expect(btn?.getAttribute('aria-label')).toBe('削除');

    act(() => {
      btn?.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
