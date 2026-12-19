import { act, type ChangeEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractSpacerIdsFromLayout,
  toActionComboboxOptions,
  toEntityComboboxOptions,
  toSpaceComboboxOptions,
  toStatusComboboxOptions,
  toViewComboboxOptions,
} from '../kintone-select';
import { SliderField } from '../slider';
import { NullableNumberField, NumberField, TextField } from '../text-field';

describe('SliderField', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('現在値とラベルを描画し、値変更を通知する', () => {
    const onValueChange = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <SliderField
          label='Temperature'
          value={0.7}
          min={0}
          max={2}
          step={0.1}
          marks={[
            { value: 0, label: '厳格' },
            { value: 2, label: '創造的' },
          ]}
          onValueChange={onValueChange}
        />
      );
    });

    expect(container.textContent).toContain('0.7');
    expect(container.textContent).toContain('厳格');
    expect(container.textContent).toContain('創造的');

    const input = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    act(() => {
      setter?.call(input, '1.2');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(onValueChange).toHaveBeenCalledWith(1.2);
    act(() => root.unmount());
  });
});

describe('TextField / NumberField / NullableNumberField extensions', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('TextField と NumberField に前後アドーンメントを描画できる', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <>
          <TextField
            label='金額'
            startAdornment='¥'
            value='100'
            onChange={(_e: ChangeEvent<HTMLInputElement>) => {}}
          />
          <NumberField
            label='許容誤差'
            startAdornment='±'
            endAdornment='%'
            value={5}
            onValueChange={vi.fn()}
          />
        </>
      );
    });

    expect(container.textContent).toContain('¥');
    expect(container.textContent).toContain('±');
    expect(container.textContent).toContain('%');
    act(() => root.unmount());
  });

  it('NullableNumberField は空欄入力時に null を通知する', () => {
    const onValueChange = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <NullableNumberField
          label='最大幅'
          endAdornment='px'
          value={320}
          onValueChange={onValueChange}
        />
      );
    });

    const input = container.querySelector('input') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

    act(() => {
      input.focus();
      setter?.call(input, '');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(onValueChange).toHaveBeenCalledWith(null);
    act(() => root.unmount());
  });

  it('NumberField は allowDecimal={false} のとき小数点入力を拒否する', () => {
    const onValueChange = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <NumberField label='日数' value={7} allowDecimal={false} onValueChange={onValueChange} />
      );
    });

    const input = container.querySelector('input') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

    act(() => {
      input.focus();
      setter?.call(input, '3.5');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(onValueChange).not.toHaveBeenCalled();
    act(() => root.unmount());
  });
});

describe('kintone-select-extra helpers', () => {
  it('views を index 順で 2 段表示オプションに変換できる', () => {
    const options = toViewComboboxOptions({
      一覧B: { id: '20', name: '一覧B', type: 'CUSTOM', index: '2' },
      一覧A: { id: '10', name: '一覧A', type: 'LIST', index: '1' },
    });
    expect(options.map((o) => o.value)).toEqual(['10', '20']);
    expect(options[1]?.meta).toContain('カスタマイズ');
  });

  it('レイアウト配列から GROUP 内を含む SPACER 要素IDを重複なく抽出する', () => {
    const ids = extractSpacerIdsFromLayout([
      {
        type: 'ROW',
        fields: [
          { type: 'SPACER', elementId: 'space_a' },
          { type: 'SPACER', elementId: '' },
        ],
      },
      {
        type: 'GROUP',
        layout: [
          {
            type: 'ROW',
            fields: [
              { type: 'SPACER', elementId: 'space_b' },
              { type: 'SPACER', elementId: 'space_a' },
            ],
          },
        ],
      },
    ]);
    expect(ids).toEqual(['space_a', 'space_b']);
    expect(toSpaceComboboxOptions(ids)).toHaveLength(2);
  });

  it('ステータス・アクション・エンティティの変換ができる', () => {
    const statuses = toStatusComboboxOptions({
      完了: { name: '完了', index: '2' },
      未着手: { name: '未着手', index: '0' },
    });
    expect(statuses.map((s) => s.value)).toEqual(['未着手', '完了']);

    const actions = toActionComboboxOptions([
      { name: '申請', from: '未着手', to: '承認待ち' },
      { name: '申請', from: '差戻し', to: '承認待ち' },
    ]);
    expect(actions).toHaveLength(1);
    expect(actions[0]?.meta).toBe('未着手 → 承認待ち');

    const entities = toEntityComboboxOptions([{ code: 'u1', name: '山田太郎' }], {
      entityType: 'user',
    });
    expect(entities[0]?.meta).toBe('コード: u1');
  });
});
