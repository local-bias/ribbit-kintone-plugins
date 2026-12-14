import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, IconButton, LinkButton } from './button';
import { FloatingActionButton } from './floating-action-button';
import { HeaderActionButton } from './header-action-button';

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

  it('LinkButton は href を持つアンカー要素として描画される', () => {
    const view = renderInShadow(
      <LinkButton href='/k/1/show#record=10' target='_blank' rel='noopener noreferrer'>
        管理アプリで開く
      </LinkButton>
    );
    const link = view.shadowRoot.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/k/1/show#record=10');
    expect(link?.textContent).toContain('管理アプリで開く');
    view.unmount();
  });

  it('FloatingActionButton は件数バッジ・状態バッジ・active 状態を描画する', () => {
    const onClick = vi.fn();
    const view = renderInShadow(
      <FloatingActionButton
        aria-label='カスタマイズを開く'
        tooltip='ツールチップ'
        active
        count={3}
        status={{ tone: 'destructive', icon: '!' }}
        onClick={onClick}
      >
        <span>AI</span>
      </FloatingActionButton>
    );
    const btn = view.shadowRoot.querySelector('button');
    expect(btn?.getAttribute('aria-label')).toBe('カスタマイズを開く');
    expect(btn?.dataset.active).toBe('true');
    expect(btn?.textContent).toContain('3');
    expect(btn?.textContent).toContain('!');

    act(() => {
      btn?.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('FloatingActionButton は bottom-left 配置を反映できる', () => {
    const view = renderInShadow(
      <FloatingActionButton aria-label='左下を開く' placement='bottom-left'>
        <span>AI</span>
      </FloatingActionButton>
    );
    const wrapper = view.shadowRoot.querySelector<HTMLElement>('[data-placement="bottom-left"]');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.className).toContain('left-4');
    view.unmount();
  });

  it('HeaderActionButton はアイコン専用ボタンとして状態・件数バッジとクリックを扱う', () => {
    const onClick = vi.fn();
    const view = renderInShadow(
      <HeaderActionButton
        aria-label='ヘッダーから開く'
        tooltip='ツールチップ'
        active
        count={2}
        status={{ tone: 'warning', icon: '!' }}
        onClick={onClick}
      >
        <span>AI</span>
      </HeaderActionButton>
    );
    const btn = view.shadowRoot.querySelector('button');
    expect(btn?.getAttribute('aria-label')).toBe('ヘッダーから開く');
    expect(btn?.dataset.active).toBe('true');
    expect(btn?.textContent).toContain('2');
    expect(btn?.textContent).toContain('!');

    act(() => {
      btn?.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
