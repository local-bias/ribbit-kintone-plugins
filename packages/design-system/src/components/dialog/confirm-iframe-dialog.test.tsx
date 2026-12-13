import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './confirm-dialog';
import { IframeDialog } from './iframe-dialog';

afterEach(() => {
  document.documentElement.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('overflow-x');
  document.documentElement.style.removeProperty('overflow-y');
  document.documentElement.style.removeProperty('scrollbar-gutter');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('padding-right');
});

describe('ConfirmDialog', () => {
  it('確認ボタンとキャンセルボタンが動作する', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    const view = renderInShadow(
      <ConfirmDialog
        open
        title='カードを削除しますか？'
        description='この操作は取り消せません。'
        confirmLabel='削除する'
        cancelLabel='キャンセル'
        tone='destructive'
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    expect(view.shadowRoot.textContent).toContain('カードを削除しますか？');
    expect(view.shadowRoot.textContent).toContain('この操作は取り消せません。');

    const buttons = Array.from(view.shadowRoot.querySelectorAll('button'));
    const confirmBtn = buttons.find((b) => b.textContent === '削除する');
    const cancelBtn = buttons.find((b) => b.textContent === 'キャンセル');

    act(() => confirmBtn?.click());
    expect(onConfirm).toHaveBeenCalledTimes(1);

    act(() => cancelBtn?.click());
    expect(onClose).toHaveBeenCalledTimes(1);

    view.unmount();
  });
});

describe('IframeDialog', () => {
  it('iframe を表示し、ロード完了でローダーを消し、同一オリジンの closeMessageTypes で閉じる', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <IframeDialog
        open
        title='レコードを編集'
        src='https://example.test/edit?id=1'
        loadingText='編集画面を読み込んでいます...'
        closeMessageTypes={['kanban-edit-submit-success', 'kanban-edit-cancelled']}
        onClose={onClose}
      />
    );

    const iframe = view.shadowRoot.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('src')).toBe('https://example.test/edit?id=1');
    expect(view.shadowRoot.textContent).toContain('編集画面を読み込んでいます...');

    act(() => {
      iframe?.dispatchEvent(new Event('load'));
    });
    expect(view.shadowRoot.textContent).not.toContain('編集画面を読み込んでいます...');

    // 異なるオリジンからのメッセージは無視する
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example',
          data: { type: 'kanban-edit-submit-success' },
        })
      );
    });
    expect(onClose).not.toHaveBeenCalled();

    // 同一オリジンの指定メッセージで閉じ、同一サイクル内の重複メッセージは 1 回のみ発火する
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'kanban-edit-submit-success' },
        })
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'kanban-edit-cancelled' },
        })
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // 親が open=false → true で同じ src を再表示したときにローディング状態がリセットされる
    view.rerender(
      <IframeDialog
        open={false}
        title='レコードを編集'
        src='https://example.test/edit?id=1'
        loadingText='編集画面を読み込んでいます...'
        closeMessageTypes={['kanban-edit-submit-success', 'kanban-edit-cancelled']}
        onClose={onClose}
      />
    );
    view.rerender(
      <IframeDialog
        open
        title='レコードを編集'
        src='https://example.test/edit?id=1'
        loadingText='編集画面を読み込んでいます...'
        closeMessageTypes={['kanban-edit-submit-success', 'kanban-edit-cancelled']}
        onClose={onClose}
      />
    );
    expect(view.shadowRoot.textContent).toContain('編集画面を読み込んでいます...');

    view.unmount();
  });
});
