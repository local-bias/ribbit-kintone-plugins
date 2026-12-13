import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CollapsibleCard } from './collapsible-card';

describe('CollapsibleCard (Shadow Root)', () => {
  it('非制御モードで見出しボタンのクリックにより展開・折りたたみが切り替わる', () => {
    const view = renderInShadow(
      <CollapsibleCard
        title='計算1'
        leading={<span>1</span>}
        summary='入力時の日付 / 月を1加算'
        notice={<div>警告メッセージ</div>}
      >
        <div>詳細設定コンテンツ</div>
      </CollapsibleCard>
    );

    const trigger = view.shadowRoot.querySelector('button[aria-expanded]') as HTMLButtonElement;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBeNull();
    expect(view.shadowRoot.textContent).toContain('警告メッセージ');
    expect(view.shadowRoot.textContent).not.toContain('詳細設定コンテンツ');

    act(() => {
      trigger.click();
    });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const panelId = trigger.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();
    expect(panelId ? view.shadowRoot.getElementById(panelId) : null).not.toBeNull();
    expect(view.shadowRoot.textContent).toContain('詳細設定コンテンツ');

    view.unmount();
  });

  it('制御モードで actions クリックが開閉に影響しない', () => {
    const onExpandedChange = vi.fn();
    const onAction = vi.fn();

    const view = renderInShadow(
      <CollapsibleCard
        expanded
        onExpandedChange={onExpandedChange}
        title='計算A'
        actions={
          <button type='button' onClick={onAction}>
            複製
          </button>
        }
      >
        <div>本文</div>
      </CollapsibleCard>
    );

    const buttons = Array.from(view.shadowRoot.querySelectorAll('button'));
    const actionButton = buttons.find((b) => b.textContent === '複製');
    expect(actionButton).toBeDefined();
    act(() => {
      actionButton?.click();
    });

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onExpandedChange).not.toHaveBeenCalled();

    view.unmount();
  });
});
