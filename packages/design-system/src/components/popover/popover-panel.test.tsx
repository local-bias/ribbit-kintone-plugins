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
});
