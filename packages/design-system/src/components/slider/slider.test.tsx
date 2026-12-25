import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SliderField } from './slider';

describe('SliderField', () => {
  it('値変更・formatValue・marks・範囲外/NaN クランプ・min===max ガードを処理する', () => {
    const onValueChange = vi.fn();
    const view = renderInShadow(
      <SliderField
        label='透明度'
        value={150}
        min={0}
        max={100}
        step={10}
        onValueChange={onValueChange}
        formatValue={(v) => `${v}%`}
        marks={[{ value: 0, label: '低' }, { value: 100 }]}
      />
    );
    const input = view.shadowRoot.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input.value).toBe('100');
    expect(view.shadowRoot.textContent).toContain('100%');
    expect(view.shadowRoot.textContent).toContain('低');
    expect(view.shadowRoot.textContent).toContain('100');

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, '40');
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onValueChange).toHaveBeenCalledWith(40);

    view.rerender(
      <SliderField
        label='透明度'
        value={Number.NaN}
        min={10}
        max={10}
        showValue={false}
        onValueChange={onValueChange}
        error='不正な値'
        disabled
      />
    );
    expect(input.value).toBe('10');
    expect(input.disabled).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-message`);
    expect(view.shadowRoot.textContent).not.toContain('10%');
    expect(view.shadowRoot.textContent).toContain('不正な値');
    view.unmount();
  });
});
