import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { createDefaultFieldFormat } from '@/schema/report-template';
import {
  formatFieldValue,
  makeUniqueFileName,
  renderFileNameTemplate,
  resolveSystemBindingValue,
  sanitizeFileName,
} from './formatter';

describe('formatter', () => {
  it('数値フォーマット（カンマ・端数処理・接頭辞/接尾辞）が正しく動作する', () => {
    const field = { type: 'NUMBER', value: '1234567.89' } as kintoneAPI.field.OneOf;
    expect(
      formatFieldValue(field, {
        ...createDefaultFieldFormat('number'),
        thousandsSeparator: true,
        decimalPlaces: 0,
        roundingMode: 'floor',
        prefix: '¥',
        suffix: '円',
      })
    ).toBe('¥1,234,567円');

    expect(
      formatFieldValue(field, {
        ...createDefaultFieldFormat('number'),
        thousandsSeparator: true,
        decimalPlaces: 1,
        roundingMode: 'round',
      })
    ).toBe('1,234,567.9');

    // 浮動小数点誤差境界 & 負数の絶対値基準丸め
    expect(
      formatFieldValue({ type: 'NUMBER', value: '1.005' } as kintoneAPI.field.OneOf, {
        ...createDefaultFieldFormat('number'),
        decimalPlaces: 2,
        roundingMode: 'round',
      })
    ).toBe('1.01');
    expect(
      formatFieldValue({ type: 'NUMBER', value: '1.13' } as kintoneAPI.field.OneOf, {
        ...createDefaultFieldFormat('number'),
        decimalPlaces: 2,
        roundingMode: 'floor',
      })
    ).toBe('1.13');
    expect(
      formatFieldValue({ type: 'NUMBER', value: '-1.29' } as kintoneAPI.field.OneOf, {
        ...createDefaultFieldFormat('number'),
        decimalPlaces: 1,
        roundingMode: 'floor',
      })
    ).toBe('-1.2');
    expect(
      formatFieldValue(
        {
          type: 'RICH_TEXT',
          value: '<div>1行目</div><div>&amp;lt;tag&amp;gt;</div>',
        } as kintoneAPI.field.OneOf,
        createDefaultFieldFormat('text')
      )
    ).toBe('1行目\n&lt;tag&gt;');
    expect(
      formatFieldValue({ type: 'NUMBER', value: '0.0000001' } as kintoneAPI.field.OneOf, {
        ...createDefaultFieldFormat('number'),
        decimalPlaces: 2,
        roundingMode: 'ceil',
      })
    ).toBe('0.01');
  });

  it('日付フォーマット（西暦・和暦・元年表記）が正しく動作する', () => {
    const reiwaStart = { type: 'DATE', value: '2019-05-01' } as kintoneAPI.field.OneOf;
    const heiseiEnd = { type: 'DATE', value: '2019-04-30' } as kintoneAPI.field.OneOf;
    const normalDate = { type: 'DATE', value: '2026-12-12' } as kintoneAPI.field.OneOf;

    expect(
      formatFieldValue(reiwaStart, {
        ...createDefaultFieldFormat('date'),
        dateFormat: 'wareki-long',
      })
    ).toBe('令和元年5月1日');

    expect(
      formatFieldValue(heiseiEnd, {
        ...createDefaultFieldFormat('date'),
        dateFormat: 'wareki-long',
      })
    ).toBe('平成31年4月30日');

    expect(
      formatFieldValue(normalDate, {
        ...createDefaultFieldFormat('date'),
        dateFormat: 'wareki-short',
      })
    ).toBe('R8.12.12');

    expect(
      formatFieldValue(normalDate, {
        ...createDefaultFieldFormat('date'),
        dateFormat: 'yyyy年M月d日',
      })
    ).toBe('2026年12月12日');
  });

  it('チェックボックス・ユーザー選択をセパレータで結合する', () => {
    const check = {
      type: 'CHECK_BOX',
      value: ['A案', 'B案'],
    } as kintoneAPI.field.OneOf;
    expect(
      formatFieldValue(check, { ...createDefaultFieldFormat('text'), arraySeparator: ' / ' })
    ).toBe('A案 / B案');

    const users = {
      type: 'USER_SELECT',
      value: [
        { code: 'u1', name: '山田太郎' },
        { code: 'u2', name: '鈴木花子' },
      ],
    } as kintoneAPI.field.OneOf;
    expect(formatFieldValue(users, createDefaultFieldFormat('text'))).toBe('山田太郎、鈴木花子');
  });

  it('システムバインディングのページ番号と日付を展開する', () => {
    const ctx = {
      page: 2,
      totalPages: 5,
      now: new Date(2026, 11, 12, 9, 5),
      recordId: '101',
      appId: '7',
      templateName: '請求書',
    };
    expect(
      resolveSystemBindingValue('pageOfTotal', createDefaultFieldFormat('page-number'), ctx)
    ).toBe('2 / 5');
    expect(resolveSystemBindingValue('today', createDefaultFieldFormat('date'), ctx)).toBe(
      '2026/12/12'
    );
  });

  it('ファイル名テンプレートを展開し禁止文字除去・重複連番付与を行う', () => {
    const record = {
      顧客名: { type: 'SINGLE_LINE_TEXT', value: '株式会社A/B:テスト' },
    } as unknown as kintoneAPI.RecordData;

    const rendered = renderFileNameTemplate({
      template: '{{$templateName}}_{{顧客名}}_{{$id}}',
      record,
      recordId: '15',
      templateName: '請求書',
      now: new Date(2026, 11, 12),
      defaultExtension: '.pdf',
    });
    expect(rendered).toBe('請求書_株式会社A_B_テスト_15.pdf');
    expect(sanitizeFileName('..///:::*')).toBe('_______');

    const used = new Set<string>();
    expect(makeUniqueFileName('invoice.pdf', used)).toBe('invoice.pdf');
    expect(makeUniqueFileName('invoice.pdf', used)).toBe('invoice_2.pdf');
    expect(makeUniqueFileName('INVOICE.PDF', used)).toBe('INVOICE_3.PDF');
  });
});
