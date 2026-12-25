import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';

describe('Alert', () => {
  it('トーンに応じて role を切り替え、title / children / icon を描画する', () => {
    const view = renderInShadow(
      <Alert tone='destructive' title='エラー' icon={<span>!</span>}>
        詳細メッセージ
      </Alert>
    );
    const el = view.shadowRoot.querySelector('[role="alert"]');
    expect(el).not.toBeNull();
    expect(el?.textContent).toContain('エラー');
    expect(el?.textContent).toContain('詳細メッセージ');
    expect(el?.textContent).toContain('!');

    for (const tone of ['info', 'success', 'warning', 'highlight'] as const) {
      view.rerender(<Alert tone={tone}>内容</Alert>);
      expect(view.shadowRoot.querySelector('[role="status"]')).not.toBeNull();
    }
    view.unmount();
  });

  it('compact の有無で action の配置とクラスを切り替える', () => {
    const view = renderInShadow(
      <Alert title='お知らせ' action={<button type='button'>実行</button>}>
        本文
      </Alert>
    );
    const normalAction = view.shadowRoot.querySelector('button')?.parentElement;
    expect(normalAction?.className).toContain('mt-3');

    view.rerender(
      <Alert compact title='お知らせ' action={<button type='button'>実行</button>}>
        本文
      </Alert>
    );
    const compactAction = view.shadowRoot.querySelector('button')?.parentElement;
    expect(compactAction?.className).toContain('shrink-0');
    view.unmount();
  });
});
