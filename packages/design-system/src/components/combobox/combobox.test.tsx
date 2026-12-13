import { renderInShadow } from '@repo/shadow-dom/testing';
import { act, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { Combobox, type ComboboxOption, MultiCombobox } from './index';

const APP_OPTIONS: ComboboxOption[] = [
  { value: '12', label: '顧客マスタ', meta: 'id: 12', group: 'マスタ' },
  { value: '24', label: '商談管理', meta: 'id: 24', group: '営業', disabled: true },
  { value: '35', label: '案件一覧', meta: 'id: 35', group: '営業', keywords: ['deals', 'sales'] },
  { value: '48', label: '商品マスタ', meta: 'id: 48', group: 'マスタ' },
];

function setInputValue(input: HTMLInputElement, value: string): void {
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  nativeSetter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Combobox / MultiCombobox (Shadow Root + Top Layer)', () => {
  it('Combobox で 2段表示・グループ見出し(ARIA)・検索絞り込み・disabled スキップ付きキーボード選択・クリッククリアが動作する', () => {
    const onChangeSpy = vi.fn();

    function Harness() {
      const [val, setVal] = useState('');
      return (
        <Combobox
          label='対象アプリ'
          options={APP_OPTIONS}
          value={val}
          onChange={(next, opt) => {
            onChangeSpy(next, opt);
            setVal(next);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.getAttribute('aria-controls')).toBeNull();

    // フォーカスで展開し、グループ見出し（aria-labelledby 付き）と 2段表示が描画される
    act(() => {
      input.focus();
    });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const listbox = view.shadowRoot.querySelector('[role="listbox"]');
    expect(input.getAttribute('aria-controls')).toBe(listbox?.id);
    const groups = Array.from(view.shadowRoot.querySelectorAll('[role="group"]'));
    expect(groups).toHaveLength(2);
    for (const group of groups) {
      const labelId = group.getAttribute('aria-labelledby');
      expect(labelId).toBeTruthy();
      expect(view.shadowRoot.getElementById(labelId ?? '')).not.toBeNull();
    }
    expect(listbox?.textContent).toContain('id: 12');
    expect(listbox?.textContent).toContain('顧客マスタ');

    // ポップアップ内のスクロールバー／見出し押下は defaultPrevented となりフォーカス維持される
    const popup = view.shadowRoot.querySelector('.rb-combobox-popup') as HTMLElement | null;
    const popupMouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    popup?.dispatchEvent(popupMouseDown);
    expect(popupMouseDown.defaultPrevented).toBe(true);

    // スペース区切り AND 検索（キーワード + メタ情報）
    act(() => {
      setInputValue(input, 'sales 35');
    });
    const filteredOptions = Array.from(view.shadowRoot.querySelectorAll('[role="option"]'));
    expect(filteredOptions).toHaveLength(1);
    expect(filteredOptions[0]?.textContent).toContain('案件一覧');

    // 一致 0 件時は listbox が描画されず aria-controls も無効参照にならない
    act(() => {
      setInputValue(input, '存在しないアプリ名');
    });
    expect(view.shadowRoot.querySelector('[role="listbox"]')).toBeNull();
    expect(input.getAttribute('aria-controls')).toBeNull();

    // 検索を空に戻して ArrowDown で disabled な「商談管理」をスキップする
    act(() => {
      setInputValue(input, '');
    });
    // buildComboboxSections 順: マスタ(顧客マスタ=0, 商品マスタ=1) → 営業(商談管理[disabled]=2, 案件一覧=3)
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(input.getAttribute('aria-activedescendant')).toContain('-option-3');

    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith('35', APP_OPTIONS[2]);
    expect(input.value).toBe('案件一覧');
    expect(input.getAttribute('aria-expanded')).toBe('false');

    // クリアボタンは通常の click() で選択解除できる
    const clearBtn = view.shadowRoot.querySelector(
      'button[aria-label="選択をクリア"]'
    ) as HTMLButtonElement | null;
    expect(clearBtn).not.toBeNull();
    act(() => {
      clearBtn?.click();
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith('', null);
    expect(input.value).toBe('');

    view.unmount();
  });

  it('日本語 IME 変換中は Enter / Escape / ArrowDown で誤選択・誤閉鎖しない', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <Combobox label='対象アプリ' options={APP_OPTIONS} value='' onChange={onChange} />
    );
    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

    act(() => {
      input.focus();
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('MultiCombobox で連続クリック選択・チップ表示・×削除・Backspace 削除が動作し、右クリックでは誤展開しない', () => {
    const onChangeSpy = vi.fn();

    function Harness() {
      const [vals, setVals] = useState<string[]>([]);
      return (
        <MultiCombobox
          label='対象ユーザー'
          options={[
            { value: 'taro', label: '山田 太郎', meta: 'taro@example.com' },
            { value: 'hanako', label: '鈴木 花子', meta: 'hanako@example.com' },
            { value: 'jiro', label: '佐藤 次郎', meta: 'jiro@example.com' },
          ]}
          values={vals}
          onChange={(next, opts) => {
            onChangeSpy(next, opts);
            setVals(next);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    const control = view.shadowRoot.querySelector('.rb-combobox-control') as HTMLElement;
    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

    // 右クリックでは開かない
    act(() => {
      control.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
    });
    expect(input.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      input.focus();
    });

    const getOptions = () =>
      Array.from(view.shadowRoot.querySelectorAll<HTMLElement>('[role="option"]'));

    // 1件目・2件目を連続クリック選択（既定で閉じない）
    act(() => {
      getOptions()[0]?.click();
    });
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(onChangeSpy).toHaveBeenLastCalledWith(
      ['taro'],
      [expect.objectContaining({ value: 'taro' })]
    );

    act(() => {
      getOptions()[1]?.click();
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith(
      ['taro', 'hanako'],
      [expect.objectContaining({ value: 'taro' }), expect.objectContaining({ value: 'hanako' })]
    );

    // チップの × ボタンで先頭を削除
    const removeTaro = view.shadowRoot.querySelector(
      'button[aria-label="山田 太郎 を削除"]'
    ) as HTMLButtonElement | null;
    expect(removeTaro).not.toBeNull();
    act(() => {
      removeTaro?.click();
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith(
      ['hanako'],
      [expect.objectContaining({ value: 'hanako' })]
    );

    // 入力空で Backspace を押すと最後のチップを削除
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith([], []);

    view.unmount();
  });

  it('freeSolo=true で既存候補に部分一致する任意文字列を Enter 確定でき、Tab でも trim 確定・maxVisibleOptions 制限が機能する', () => {
    const onChangeSpy = vi.fn();
    const manyOptions: ComboboxOption[] = [
      { value: 'gpt-4o', label: 'GPT-4o' },
      ...Array.from({ length: 14 }, (_, i) => ({
        value: `model-${i}`,
        label: `Model ${i}`,
      })),
    ];

    function Harness() {
      const [val, setVal] = useState('');
      return (
        <Combobox
          label='AI モデル'
          options={manyOptions}
          value={val}
          freeSolo
          maxVisibleOptions={5}
          onChange={(next, opt) => {
            onChangeSpy(next, opt);
            setVal(next);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

    act(() => {
      input.focus();
    });

    expect(view.shadowRoot.querySelectorAll('[role="option"]')).toHaveLength(5);
    expect(view.shadowRoot.textContent).toContain('先頭 5 件を表示中（全 15 件）');

    // 部分一致する候補（gpt-4o）があっても自動ハイライトで上書きされず、任意値 gpt-4 を Enter 確定できる
    act(() => {
      setInputValue(input, 'gpt-4');
    });
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith('gpt-4', null);

    // Tab で閉じる際も前後空白の trim + ラベル照合が行われる
    act(() => {
      input.focus();
      setInputValue(input, '  GPT-4o  ');
    });
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith('gpt-4o', manyOptions[0]);

    view.unmount();
  });

  it('展開中に外部から disabled=true になると即座にポップアップが閉じる', () => {
    const view = renderInShadow(
      <Combobox label='対象アプリ' options={APP_OPTIONS} value='' onChange={() => {}} />
    );
    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

    act(() => {
      input.focus();
    });
    expect(view.shadowRoot.querySelector('.rb-combobox-popup')).not.toBeNull();

    view.rerender(
      <Combobox label='対象アプリ' options={APP_OPTIONS} value='' disabled onChange={() => {}} />
    );
    expect(view.shadowRoot.querySelector('.rb-combobox-popup')).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');

    view.unmount();
  });

  it('Dialog 内で Combobox が開いているときの Escape は Combobox のみ閉じ、親への伝播と既定動作を止める', () => {
    const onDialogClose = vi.fn();
    const parentKeyDown = vi.fn();
    const view = renderInShadow(
      // biome-ignore lint/a11y/noStaticElementInteractions: Esc 伝播抑止を検証するためのテスト用親ラッパー
      <div onKeyDown={parentKeyDown}>
        <Dialog.Root open onClose={onDialogClose}>
          <Dialog.Body>
            <Combobox label='対象アプリ' options={APP_OPTIONS} value='' onChange={() => {}} />
          </Dialog.Body>
        </Dialog.Root>
      </div>
    );

    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;
    act(() => {
      input.focus();
    });
    expect(input.getAttribute('aria-expanded')).toBe('true');

    const escapeEvent = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      input.dispatchEvent(escapeEvent);
    });
    expect(escapeEvent.defaultPrevented).toBe(true);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(onDialogClose).not.toHaveBeenCalled();
    expect(parentKeyDown).not.toHaveBeenCalled();

    view.unmount();
  });

  it('MultiCombobox の freeSolo + 空候補時は不要なポップアップを出さず、blur 時にも入力値を確定する', () => {
    const onChangeSpy = vi.fn();

    function Harness() {
      const [vals, setVals] = useState<string[]>([]);
      return (
        <MultiCombobox
          label='キーワード'
          placeholder='値を入力して Enter で追加...'
          options={[]}
          values={vals}
          freeSolo
          onChange={(next) => {
            onChangeSpy(next);
            setVals(next);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

    act(() => {
      input.focus();
    });
    expect(view.shadowRoot.querySelector('.rb-combobox-popup')).toBeNull();
    expect(input.placeholder).toBe('値を入力して Enter で追加...');

    act(() => {
      setInputValue(input, '  緊急  ');
    });
    act(() => {
      input.blur();
    });
    expect(onChangeSpy).toHaveBeenLastCalledWith(['緊急']);

    view.unmount();
  });
});
