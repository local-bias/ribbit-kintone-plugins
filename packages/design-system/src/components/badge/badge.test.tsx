import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import { Badge } from './badge';

describe('Badge', () => {
  it('全 6 トーンと mono / icon を描画する', () => {
    const view = renderInShadow(<Badge>既定</Badge>);
    for (const tone of [
      'neutral',
      'primary',
      'success',
      'warning',
      'destructive',
      'highlight',
    ] as const) {
      view.rerender(
        <Badge tone={tone} mono icon={<span>*</span>}>
          {tone}
        </Badge>
      );
      const badge = view.shadowRoot.querySelector('span');
      expect(badge?.textContent).toContain(tone);
      expect(badge?.className).toContain('font-mono');
      expect(badge?.querySelector('[aria-hidden="true"]')?.textContent).toBe('*');
    }
    view.unmount();
  });
});
