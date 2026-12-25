import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import { Card, FormDescription, FormSection, Inline, Stack } from './layout';

describe('Layout', () => {
  it('Stack / Inline / Card / FormSection / FormDescription を描画する', () => {
    const view = renderInShadow(
      <Stack gap='lg'>
        <Inline gap='xs' align='end' justify='between' wrap={false}>
          <span>A</span>
          <span>B</span>
        </Inline>
        <Card elevation={1} padding='sm' subtle>
          カード内容
        </Card>
        <FormSection title='基本設定' description='説明文' badge={<span>必須</span>}>
          <FormDescription>補足説明</FormDescription>
        </FormSection>
      </Stack>
    );

    const stack = view.shadowRoot.querySelector('.rb-root')?.firstElementChild as HTMLElement;
    expect(stack.className).toContain('flex-col');
    expect(stack.className).toContain('gap-6');

    const inline = stack.firstElementChild as HTMLElement;
    expect(inline.className).toContain('items-end');
    expect(inline.className).toContain('justify-between');
    expect(inline.className).not.toContain('flex-wrap');

    const card = view.shadowRoot.querySelector('[data-elevation="1"]') as HTMLElement;
    expect(card.className).toContain('bg-bg-subtle');
    expect(card.className).toContain('p-4');

    expect(view.shadowRoot.querySelector('h2')?.textContent).toBe('基本設定');
    expect(view.shadowRoot.textContent).toContain('説明文');
    expect(view.shadowRoot.textContent).toContain('必須');
    expect(view.shadowRoot.textContent).toContain('補足説明');
    view.unmount();
  });
});
