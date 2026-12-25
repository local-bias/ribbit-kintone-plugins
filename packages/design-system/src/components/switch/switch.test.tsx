import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Switch, SwitchRow } from './switch';

describe('Switch / SwitchRow', () => {
  it('role="switch" と aria-checked をトグルし、preventDefault で中止できる', () => {
    const onCheckedChange = vi.fn();
    const view = renderInShadow(
      <Switch checked={false} onCheckedChange={onCheckedChange} aria-label='通知' size='sm' />
    );
    const btn = view.shadowRoot.querySelector('button[role="switch"]') as HTMLButtonElement;
    expect(btn.getAttribute('aria-checked')).toBe('false');
    expect(btn.getAttribute('aria-label')).toBe('通知');
    expect(btn.className).toContain('h-5');

    act(() => {
      btn.click();
    });
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    onCheckedChange.mockClear();
    view.rerender(
      <Switch
        checked={false}
        onCheckedChange={onCheckedChange}
        onClick={(e) => e.preventDefault()}
        aria-label='通知'
      />
    );
    act(() => {
      btn.click();
    });
    expect(onCheckedChange).not.toHaveBeenCalled();
    view.unmount();
  });

  it('label / description の関連付けと disabled を処理し、SwitchRow でも同様に動作する', () => {
    const onCheckedChange = vi.fn();
    const view = renderInShadow(
      <SwitchRow
        checked={true}
        onCheckedChange={onCheckedChange}
        label='有効にする'
        description='説明テキスト'
      />
    );
    const btn = view.shadowRoot.querySelector('button[role="switch"]') as HTMLButtonElement;
    const label = view.shadowRoot.querySelector('label') as HTMLLabelElement;
    expect(label.getAttribute('for')).toBe(btn.id);
    expect(label.textContent).toContain('有効にする');
    expect(label.textContent).toContain('説明テキスト');
    expect(btn.getAttribute('aria-checked')).toBe('true');

    act(() => {
      label.click();
    });
    expect(onCheckedChange).toHaveBeenCalledWith(false);

    onCheckedChange.mockClear();
    view.rerender(
      <SwitchRow checked={true} onCheckedChange={onCheckedChange} label='有効にする' disabled />
    );
    expect(btn.disabled).toBe(true);
    act(() => {
      btn.click();
    });
    expect(onCheckedChange).not.toHaveBeenCalled();
    view.unmount();
  });
});
