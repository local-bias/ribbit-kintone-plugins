import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from './progress';

describe('ProgressBar (Shadow Root)', () => {
  it('確定進捗では aria-valuenow と幅パーセンテージを設定する', () => {
    const view = renderInShadow(<ProgressBar value={42} label='レコード取得' detail='42%' />);

    const bar = view.shadowRoot.querySelector('[role="progressbar"]');
    expect(bar?.getAttribute('aria-valuenow')).toBe('42');
    expect(bar?.hasAttribute('aria-valuetext')).toBe(false);
    expect(bar?.getAttribute('aria-valuemin')).toBe('0');
    expect(bar?.getAttribute('aria-valuemax')).toBe('100');
    expect(bar?.getAttribute('aria-label')).toBe('レコード取得');
    expect(bar?.hasAttribute('data-indeterminate')).toBe(false);

    const fill = bar?.firstElementChild as HTMLElement | null;
    expect(fill?.style.width).toBe('42%');

    const labelEl = view.shadowRoot.querySelector('[title="レコード取得"]');
    expect(labelEl?.textContent).toBe('レコード取得');

    view.unmount();
  });

  it('不確定進捗と確定進捗を行き来しても ARIA 属性とインライン幅が残留しない', () => {
    const view = renderInShadow(
      <ProgressBar indeterminate label='SQLite データベースを構築中' detail='処理中' size='sm' />
    );

    const bar = view.shadowRoot.querySelector('[role="progressbar"]');
    const fill = bar?.firstElementChild as HTMLElement | null;
    expect(bar?.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar?.getAttribute('aria-valuetext')).toBe('処理中');
    expect(bar?.getAttribute('data-indeterminate')).toBe('true');
    expect(fill?.className).toContain('rb-progress-indeterminate');
    expect(fill?.style.width).toBe('');

    view.rerender(<ProgressBar value={65} label='レコード取得' detail='65%' size='sm' />);
    expect(bar?.getAttribute('aria-valuenow')).toBe('65');
    expect(bar?.hasAttribute('aria-valuetext')).toBe(false);
    expect(bar?.hasAttribute('data-indeterminate')).toBe(false);
    expect(fill?.className).not.toContain('rb-progress-indeterminate');
    expect(fill?.style.width).toBe('65%');

    view.rerender(
      <ProgressBar indeterminate label='メタデータを出力中' detail='処理中' size='sm' />
    );
    expect(bar?.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar?.getAttribute('aria-valuetext')).toBe('処理中');
    expect(bar?.getAttribute('data-indeterminate')).toBe('true');
    expect(fill?.className).toContain('rb-progress-indeterminate');
    expect(fill?.style.width).toBe('');

    view.unmount();
  });

  it('範囲外・非有限の value を 0〜100 に安全に正規化する', () => {
    const view = renderInShadow(<ProgressBar value={150} label='進捗' detail='100%' />);
    const bar = view.shadowRoot.querySelector('[role="progressbar"]');
    expect(bar?.getAttribute('aria-valuenow')).toBe('100');

    view.rerender(<ProgressBar value={-10} label='進捗' detail='0%' />);
    expect(bar?.getAttribute('aria-valuenow')).toBe('0');

    view.rerender(<ProgressBar value={Number.NaN} label='進捗' detail='0%' />);
    expect(bar?.getAttribute('aria-valuenow')).toBe('0');
    const fill = bar?.firstElementChild as HTMLElement | null;
    expect(fill?.style.width).toBe('0%');

    view.unmount();
  });
});
