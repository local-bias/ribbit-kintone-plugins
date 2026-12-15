import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { Popover } from './popover-panel';

describe('Popover', () => {
  it('トリガークリックでパネルを開閉し、children の close コールバックで閉じられる', () => {
    const view = renderInShadow(
      <Popover triggerLabel='フィルタ' panelAriaLabel='フィルタ条件' active>
        {({ close }) => (
          <div>
            <span>絞り込み項目</span>
            <button type='button' onClick={close}>
              閉じる
            </button>
          </div>
        )}
      </Popover>
    );

    const trigger = view.shadowRoot.querySelector(
      'button[aria-haspopup="dialog"]'
    ) as HTMLButtonElement | null;
    const panel = view.shadowRoot.querySelector('[role="dialog"]') as HTMLDivElement | null;
    expect(trigger).not.toBeNull();
    expect(panel).not.toBeNull();
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      trigger?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(panel?.hidden).toBe(false);

    const closeBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find(
      (btn) => btn.textContent === '閉じる'
    );
    act(() => {
      closeBtn?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');

    view.unmount();
  });

  it('triggerIcon と triggerTooltip でアイコン専用ボタン＋ホバーツールチップを描画し、展開中はツールチップを隠す', () => {
    const view = renderInShadow(
      <Popover
        triggerIcon={<span>i</span>}
        triggerAriaLabel='詳細情報'
        triggerTooltip='ホバー説明'
        panelAriaLabel='詳細情報'
      >
        <div>詳細内容</div>
      </Popover>
    );

    const trigger = view.shadowRoot.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]'
    );
    expect(trigger?.getAttribute('aria-label')).toBe('詳細情報');

    // ホバーでツールチップ表示
    act(() => {
      trigger?.parentElement?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(view.shadowRoot.querySelector('[role="tooltip"]')?.textContent).toBe('ホバー説明');

    // クリックでポップオーバー展開 → ツールチップは抑止される
    act(() => {
      trigger?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    // Escape でポップオーバーが閉じ、ツールチップも勝手に再表示されない
    act(() => {
      view.shadowRoot.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(view.shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

    view.unmount();
  });

  it('IME 変換中の Escape では Popover を閉じない', () => {
    const view = renderInShadow(
      <Popover triggerIcon={<span>i</span>} triggerAriaLabel='詳細' panelAriaLabel='詳細'>
        <input type='text' aria-label='入力' />
      </Popover>
    );

    const trigger = view.shadowRoot.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]'
    );
    act(() => {
      trigger?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      view.shadowRoot.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          isComposing: true,
          bubbles: true,
          cancelable: true,
        })
      );
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');

    view.unmount();
  });

  it('Popover 内に開いた dialog[open] があるときは Escape を内側の dialog へ譲る', () => {
    const view = renderInShadow(
      <Popover triggerIcon={<span>i</span>} triggerAriaLabel='詳細' panelAriaLabel='詳細'>
        <dialog open>確認ダイアログ</dialog>
      </Popover>
    );

    const trigger = view.shadowRoot.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]'
    );
    act(() => {
      trigger?.click();
    });
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      view.shadowRoot.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
    });
    // 内側の dialog[open] があるため Popover 自体は閉じない
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');

    view.unmount();
  });
});
