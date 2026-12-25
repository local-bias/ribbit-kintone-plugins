import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import { Loader, Skeleton } from './skeleton';

describe('Skeleton / Loader', () => {
  it('Skeleton は aria-hidden で指定サイズクラスを適用する', () => {
    const view = renderInShadow(<Skeleton width='md' height='lg' />);
    const el = view.shadowRoot.querySelector('.rb-root')?.firstElementChild as HTMLElement;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.className).toContain('w-65');
    expect(el.className).toContain('h-20');
    view.unmount();
  });

  it('Loader は role="status" で label を任意表示する', () => {
    const view = renderInShadow(<Loader />);
    const el = view.shadowRoot.querySelector('[role="status"]');
    expect(el).not.toBeNull();
    expect(el?.querySelector('p')).toBeNull();

    view.rerender(<Loader label='読み込み中...' />);
    expect(view.shadowRoot.querySelector('p')?.textContent).toBe('読み込み中...');
    view.unmount();
  });
});
