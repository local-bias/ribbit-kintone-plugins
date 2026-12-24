import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox, CheckboxGroup, SegmentedControl } from './index';

describe('CheckboxGroup', () => {
  it('部分選択から全選択・解除しても、無効項目と候補外の値は保持する', () => {
    const change = vi.fn();
    const group = (value: string[]) => (
      <CheckboxGroup
        aria-label='対象画面'
        selectAllLabel='すべての画面'
        value={value}
        onValueChange={change}
        options={[
          { value: 'add', label: '追加' },
          { value: 'edit', label: '編集' },
          { value: 'detail', label: '詳細', disabled: true },
        ]}
      />
    );
    const view = renderInShadow(group(['edit', 'detail', 'other']));
    const [all, add, edit, detail] = view.shadowRoot.querySelectorAll('input');
    if (!all || !add || !edit || !detail) throw new Error('対象画面が不足しています');
    expect(all.indeterminate).toBe(true);
    expect(detail.disabled).toBe(true);
    expect(view.rootElement.textContent).toContain('1 / 2');
    act(() => all.click());
    expect(change).toHaveBeenLastCalledWith(['edit', 'detail', 'other', 'add']);
    view.rerender(group(change.mock.lastCall?.[0]));
    expect(all.indeterminate).toBe(false);
    expect(all.checked && add.checked && edit.checked).toBe(true);
    act(() => all.click());
    expect(change).toHaveBeenLastCalledWith(['detail', 'other']);
    view.rerender(group(['detail', 'other']));
    expect(all.indeterminate || all.checked).toBe(false);
    act(() => add.click());
    expect(change).toHaveBeenLastCalledWith(['detail', 'other', 'add']);
    view.unmount();
  });

  it('選択できる候補がないときは一括操作を無効にする', () => {
    const view = renderInShadow(
      <CheckboxGroup
        aria-label='一覧'
        selectAllLabel='すべて'
        value={[]}
        options={[]}
        onValueChange={vi.fn()}
      />
    );
    expect(view.shadowRoot.querySelector('input')?.disabled).toBe(true);
    view.unmount();
  });

  it('ラベルを別途表示するチェックボックスにも名前を付けられる', () => {
    const view = renderInShadow(
      <Checkbox checked={false} aria-label='請求日' onCheckedChange={vi.fn()} />
    );
    expect(view.shadowRoot.querySelector('input')?.getAttribute('aria-label')).toBe('請求日');
    view.unmount();
  });
});

describe('SegmentedControl', () => {
  it('アイコンの名前とグループの独立性を保ち、選択可能な項目だけ変更する', () => {
    const change = vi.fn();
    const options = [
      { value: 'left', label: '左', content: <span>←</span> },
      { value: 'center', label: '中央', disabled: true },
      { value: 'right', label: '右' },
    ];
    const view = renderInShadow(
      <>
        <SegmentedControl aria-label='揃え' value='left' onValueChange={change} options={options} />
        <SegmentedControl
          aria-label='継承元'
          disabled
          value='left'
          onValueChange={change}
          options={options}
        />
      </>
    );
    const [left, center, right, second] = view.shadowRoot.querySelectorAll('input');
    if (!left || !center || !right || !second) throw new Error('選択肢が不足しています');
    expect(left.checked).toBe(true);
    expect(left.getAttribute('aria-label')).toBe('左');
    expect(left.name).toBe(right.name);
    expect(left.name).not.toBe(second.name);
    expect(center.disabled).toBe(true);
    expect(second.disabled).toBe(true);
    act(() => {
      center.click();
      second.click();
      right.click();
    });
    expect(change).toHaveBeenCalledExactlyOnceWith('right');
    view.unmount();
  });

  it('value が null のときは全候補を未選択にし、クリックで選択できる', () => {
    const change = vi.fn();
    const view = renderInShadow(
      <SegmentedControl
        aria-label='最大幅プリセット'
        value={null}
        onValueChange={change}
        options={[
          { value: '240', label: '小 (240px)' },
          { value: '360', label: '中 (360px)' },
        ]}
      />
    );
    const inputs = Array.from(view.shadowRoot.querySelectorAll('input'));
    expect(inputs).toHaveLength(2);
    expect(inputs.every((input) => !input.checked)).toBe(true);
    act(() => inputs[1]?.click());
    expect(change).toHaveBeenCalledExactlyOnceWith('360');
    view.unmount();
  });
});
