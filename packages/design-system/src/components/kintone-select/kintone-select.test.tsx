import { renderInShadow } from '@repo/shadow-dom/testing';
import { act, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  AppCombobox,
  FieldCombobox,
  getKintoneFieldTypeLabel,
  type KintoneAppLike,
  type KintoneFieldLike,
  MultiFieldCombobox,
} from './index';

const APPS: KintoneAppLike[] = [
  { appId: '10', name: '顧客マスタ', code: 'CUSTOMER', spaceId: '3', description: '取引先管理' },
  { appId: '25', name: '請求書管理', code: 'INVOICE', spaceId: null },
];

const FIELDS_RECORD: Record<string, KintoneFieldLike> = {
  customer_name: { code: 'customer_name', label: '顧客名', type: 'SINGLE_LINE_TEXT' },
  template_json: { code: 'template_json', label: '定義JSON', type: 'MULTI_LINE_TEXT' },
  base_pdf: { code: 'base_pdf', label: 'ベースPDF', type: 'FILE' },
  total_amount: { code: 'total_amount', label: '合計金額', type: 'NUMBER' },
};

function setInputValue(input: HTMLInputElement, value: string): void {
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  nativeSetter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('kintone-select (AppCombobox / FieldCombobox / MultiFieldCombobox)', () => {
  it('AppCombobox が ID・コード・スペースID を2段表示し、選択時にアプリオブジェクトを返す', () => {
    const onChangeSpy = vi.fn();

    function Harness() {
      const [val, setVal] = useState('');
      return (
        <AppCombobox
          label='管理アプリ'
          apps={APPS}
          value={val}
          onChange={(id, app) => {
            onChangeSpy(id, app);
            setVal(id);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    try {
      const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

      act(() => {
        input.focus();
      });

      const listbox = view.shadowRoot.querySelector('[role="listbox"]');
      expect(listbox?.textContent).toContain('ID: 10 · コード: CUSTOMER · スペースID: 3');
      expect(listbox?.textContent).toContain('顧客マスタ');

      // description / code キーワードで検索できる
      act(() => {
        setInputValue(input, '取引先');
      });
      const options = view.shadowRoot.querySelectorAll('[role="option"]');
      expect(options).toHaveLength(1);

      act(() => {
        (options[0] as HTMLElement).click();
      });
      expect(onChangeSpy).toHaveBeenCalledWith('10', APPS[0]);
    } finally {
      view.unmount();
    }
  });

  it('FieldCombobox が Record 入力・filterTypes・groupBy="type" で正しく絞り込み＆グルーピングする', () => {
    const onChangeSpy = vi.fn();

    function Harness() {
      const [val, setVal] = useState('');
      return (
        <FieldCombobox
          label='テンプレート定義JSON'
          fields={FIELDS_RECORD}
          filterTypes={['MULTI_LINE_TEXT', 'FILE']}
          groupBy='type'
          value={val}
          onChange={(code, field) => {
            onChangeSpy(code, field);
            setVal(code);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    try {
      const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

      act(() => {
        input.focus();
      });

      const groups = view.shadowRoot.querySelectorAll('[role="group"]');
      expect(groups).toHaveLength(2);
      const options = view.shadowRoot.querySelectorAll('[role="option"]');
      expect(options).toHaveLength(2);
      expect(options[0]?.textContent).toContain('コード: template_json · 文字列（複数行）');
      expect(options[1]?.textContent).toContain('コード: base_pdf · 添付ファイル');

      act(() => {
        (options[1] as HTMLElement).click();
      });
      expect(onChangeSpy).toHaveBeenCalledWith('base_pdf', FIELDS_RECORD.base_pdf);
    } finally {
      view.unmount();
    }
  });

  it('MultiFieldCombobox が複数選択・チップ表示・lang="en" 時の英語ラベル切替をサポートする', () => {
    expect(getKintoneFieldTypeLabel('FILE', 'ja')).toBe('添付ファイル');
    expect(getKintoneFieldTypeLabel('FILE', 'en')).toBe('Attachment');
    expect(getKintoneFieldTypeLabel('GROUP', 'ja')).toBe('グループ');
    expect(getKintoneFieldTypeLabel('GROUP', 'en')).toBe('Field group');

    const onChangeSpy = vi.fn();

    function Harness() {
      const [vals, setVals] = useState<string[]>([]);
      return (
        <MultiFieldCombobox
          label='Target fields'
          lang='en'
          fields={Object.values(FIELDS_RECORD)}
          excludeTypes={['FILE']}
          values={vals}
          onChange={(codes, selected) => {
            onChangeSpy(codes, selected);
            setVals(codes);
          }}
        />
      );
    }

    const view = renderInShadow(<Harness />);
    try {
      const input = view.shadowRoot.querySelector('input[role="combobox"]') as HTMLInputElement;

      act(() => {
        input.focus();
      });

      const options = view.shadowRoot.querySelectorAll('[role="option"]');
      expect(options).toHaveLength(3); // FILE 除外済み
      expect(options[0]?.textContent).toContain('Code: customer_name · Text');

      act(() => {
        (options[0] as HTMLElement).click();
      });
      expect(onChangeSpy).toHaveBeenLastCalledWith(
        ['customer_name'],
        [FIELDS_RECORD.customer_name]
      );

      // チップが描画され、英語の削除ボタン aria-label が付与される
      const removeButton = view.shadowRoot.querySelector(
        'button[aria-label="Remove 顧客名"]'
      ) as HTMLButtonElement | null;
      expect(removeButton).not.toBeNull();

      // 一致0件時は英語の noOptions メッセージが表示される
      act(() => {
        setInputValue(input, 'no-such-field-xyz');
      });
      expect(view.shadowRoot.textContent).toContain('No matching options');
    } finally {
      view.unmount();
    }
  });
});
