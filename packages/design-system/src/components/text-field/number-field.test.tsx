import { renderInShadow } from '@repo/shadow-dom/testing';
import { act, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberField } from './number-field';

describe('NumberField (Shadow Root)', () => {
  it('入力途中の空文字・マイナス記号を保持し、blur 時にクランプして確定する', () => {
    const onValueChange = vi.fn();

    function Wrapper() {
      const [val, setVal] = useState(5);
      return (
        <NumberField
          label='加算日数'
          value={val}
          min={-10}
          max={100}
          emptyFallback={0}
          onValueChange={(next) => {
            setVal(next);
            onValueChange(next);
          }}
        />
      );
    }

    const view = renderInShadow(<Wrapper />);
    const input = view.shadowRoot.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('5');

    act(() => {
      input.focus();
    });

    // 空入力の途中では 0 に強制リセットされない
    act(() => {
      const nativeValueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeValueSetter?.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(input.value).toBe('');

    // '-' の入力途中も保持される
    act(() => {
      const nativeValueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeValueSetter?.call(input, '-');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(input.value).toBe('-');

    // 有効な負数入力で onValueChange が呼ばれる
    act(() => {
      const nativeValueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeValueSetter?.call(input, '-3');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onValueChange).toHaveBeenLastCalledWith(-3);

    // 範囲外（200）は max=100 にクランプされる
    act(() => {
      const nativeValueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeValueSetter?.call(input, '200');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(onValueChange).toHaveBeenLastCalledWith(100);

    // 非数値の入力は拒否され、直前のドラフト（'200'）を維持する
    act(() => {
      const nativeValueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeValueSetter?.call(input, 'abc');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(input.value).toBe('200');

    // max 超過のドラフト（'200'）から ArrowDown しても max=100 基準で 99 に減る
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(onValueChange).toHaveBeenLastCalledWith(99);
    expect(input.value).toBe('99');

    // blur で正規化表示に戻る
    act(() => {
      input.blur();
    });
    expect(input.value).toBe('99');

    view.unmount();
  });

  it('ステッパーボタンおよび上下矢印キーで step 分増減し、min/max でボタンが無効化される', () => {
    function Wrapper() {
      const [val, setVal] = useState(0);
      return (
        <NumberField
          label='オフセット'
          value={val}
          min={0}
          max={2}
          step={1}
          showStepper
          onValueChange={setVal}
        />
      );
    }

    const view = renderInShadow(<Wrapper />);
    const input = view.shadowRoot.querySelector('input') as HTMLInputElement;
    const decBtn = view.shadowRoot.querySelector(
      'button[aria-label="オフセットを減らす"]'
    ) as HTMLButtonElement;
    const incBtn = view.shadowRoot.querySelector(
      'button[aria-label="オフセットを増やす"]'
    ) as HTMLButtonElement;

    expect(decBtn.disabled).toBe(true);
    expect(incBtn.disabled).toBe(false);

    act(() => {
      incBtn.click();
    });
    expect(input.value).toBe('1');
    expect(decBtn.disabled).toBe(false);

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    });
    expect(input.value).toBe('2');
    expect(incBtn.disabled).toBe(true);

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(input.value).toBe('1');

    view.unmount();
  });
});
