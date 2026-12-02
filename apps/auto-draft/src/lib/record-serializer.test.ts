import { describe, expect, it } from 'vitest';
import {
  applyDraftToRecord,
  computeChangedFieldCodes,
  computeFieldsHash,
  computeRestoreDiff,
  extractDraftFields,
  extractRecordRevision,
  extractTitlePreview,
  type RawKintoneRecord,
} from './record-serializer';

const defaultScope = {
  fieldScopeMode: 'exclude' as const,
  targetFieldCodes: [] as string[],
  enableLookupRefresh: true,
};

describe('record-serializer', () => {
  it('復元可能なフィールドのみ抽出し、システム・CALC・FILE・disabled を除外する', () => {
    const record: RawKintoneRecord = {
      $id: { type: '__ID__', value: '10' },
      $revision: { type: '__REVISION__', value: '4' },
      record_num: { type: 'RECORD_NUMBER', value: '10' },
      calc_total: { type: 'CALC', value: '1000' },
      attachment: { type: 'FILE', value: [{ name: 'a.pdf', fileKey: 'k1' }] },
      readonly_text: { type: 'SINGLE_LINE_TEXT', value: 'locked', disabled: true },
      title: { type: 'SINGLE_LINE_TEXT', value: '案件A' },
      tags: { type: 'CHECK_BOX', value: ['緊急', '確認待ち'] },
      members: { type: 'USER_SELECT', value: [{ code: 'alice', name: 'Alice' }] },
    };

    const { fields, hasFileField } = extractDraftFields(record, defaultScope);
    expect(hasFileField).toBe(true);
    expect(Object.keys(fields).sort()).toEqual(['members', 'tags', 'title']);
    expect(extractRecordRevision(record)).toBe('4');
  });

  it('除外モード・指定のみモードで対象フィールドを制御できる', () => {
    const record: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: '公開タイトル' },
      secret: { type: 'SINGLE_LINE_TEXT', value: '機密パスワード' },
      note: { type: 'MULTI_LINE_TEXT', value: 'メモ' },
    };

    const excluded = extractDraftFields(record, {
      fieldScopeMode: 'exclude',
      targetFieldCodes: ['secret'],
    });
    expect(Object.keys(excluded.fields).sort()).toEqual(['note', 'title']);
    expect(extractTitlePreview(excluded.fields)).toBe('公開タイトル');

    const included = extractDraftFields(record, {
      fieldScopeMode: 'include',
      targetFieldCodes: ['note'],
    });
    expect(Object.keys(included.fields)).toEqual(['note']);
    expect(extractTitlePreview(included.fields)).toBe('メモ');
  });

  it('キー順序が異なっても同じフィールド内容なら同一のハッシュを返す', () => {
    const a = {
      b: { type: 'SINGLE_LINE_TEXT', value: 'hello' },
      a: { type: 'NUMBER', value: '42' },
    };
    const b = {
      a: { type: 'NUMBER', value: '42' },
      b: { type: 'SINGLE_LINE_TEXT', value: 'hello' },
    };

    expect(computeFieldsHash(a)).toBe(computeFieldsHash(b));
    expect(computeChangedFieldCodes(a, b)).toEqual([]);
  });

  it('サブテーブルの既存行 ID 維持・新規行追加・非復元セル保護を行い安全に復元する', () => {
    const currentRecord: RawKintoneRecord = {
      customer_code: { type: 'SINGLE_LINE_TEXT', value: '' },
      customer_name: { type: 'SINGLE_LINE_TEXT', value: '', disabled: true },
      items: {
        type: 'SUBTABLE',
        value: [
          {
            id: 'row-1',
            value: {
              item_name: { type: 'SINGLE_LINE_TEXT', value: '旧品目' },
              item_price: { type: 'NUMBER', value: '100' },
              item_tax: { type: 'CALC', value: '10' },
              item_file: { type: 'FILE', value: [{ name: 'old.png' }] },
              item_radio: { type: 'RADIO_BUTTON', value: '通常', disabled: true },
            },
          },
        ],
      },
    };

    const editedRecord: RawKintoneRecord = {
      ...currentRecord,
      customer_code: { type: 'SINGLE_LINE_TEXT', value: 'CUST-01' },
      items: {
        type: 'SUBTABLE',
        value: [
          {
            id: 'row-1',
            value: {
              item_name: { type: 'SINGLE_LINE_TEXT', value: '新品目1' },
              item_price: { type: 'NUMBER', value: '200' },
              item_tax: { type: 'CALC', value: '20' },
              item_file: { type: 'FILE', value: [] },
              item_radio: { type: 'RADIO_BUTTON', value: '通常', disabled: true },
            },
          },
          {
            id: 'deleted-or-new-row',
            value: {
              item_name: { type: 'SINGLE_LINE_TEXT', value: '追加品目2' },
              item_price: { type: 'NUMBER', value: '300' },
              item_tax: { type: 'CALC', value: '30' },
              item_file: { type: 'FILE', value: [] },
              item_radio: { type: 'RADIO_BUTTON', value: '通常', disabled: true },
            },
          },
        ],
      },
    };

    const { fields: draftFields } = extractDraftFields(editedRecord, defaultScope);

    const applied = applyDraftToRecord({
      currentRecord,
      draftFields,
      condition: defaultScope,
      lookupFieldCodes: new Set(['customer_code']),
    });

    expect(applied.hasFileFieldsInRecord).toBe(true);
    expect(applied.appliedFieldCodes.sort()).toEqual(['customer_code', 'items']);
    expect(applied.record.customer_code).toEqual({
      type: 'SINGLE_LINE_TEXT',
      value: 'CUST-01',
      lookup: true,
    });

    const restoredRows = applied.record.items?.value as Array<{
      id?: string;
      value: Record<string, { type: string; value: unknown }>;
    }>;
    expect(restoredRows).toHaveLength(2);
    // 既存行は ID と既存 FILE セルを維持する
    expect(restoredRows[0]?.id).toBe('row-1');
    expect(restoredRows[0]?.value.item_name?.value).toBe('新品目1');
    expect(restoredRows[0]?.value.item_file?.value).toEqual([{ name: 'old.png' }]);
    // 画面上に存在しない ID は引き継がず、新規行として安全に補完される（RADIO_BUTTON も null にしない）
    expect(restoredRows[1]?.id).toBeUndefined();
    expect(restoredRows[1]?.value.item_name?.value).toBe('追加品目2');
    expect(restoredRows[1]?.value.item_file?.value).toEqual([]);
    expect(restoredRows[1]?.value.item_radio?.value).toBe('通常');
  });

  it('型が変わったフィールドや存在しないフィールドはスキップされる', () => {
    const currentRecord: RawKintoneRecord = {
      amount: { type: 'NUMBER', value: '0' },
    };

    const applied = applyDraftToRecord({
      currentRecord,
      draftFields: {
        amount: { type: 'SINGLE_LINE_TEXT', value: 'wrong-type' },
        removed_field: { type: 'SINGLE_LINE_TEXT', value: 'gone' },
      },
      condition: defaultScope,
    });

    expect(applied.appliedFieldCodes).toEqual([]);
    expect(applied.skippedFieldCodes.sort()).toEqual(['amount', 'removed_field']);
    expect(applied.record.amount?.value).toBe('0');
  });

  it('復元差分プレビューが変更対象フィールドのみをラベル付きで返す', () => {
    const currentRecord: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: '元の件名' },
      unchanged: { type: 'SINGLE_LINE_TEXT', value: '同じ' },
      body: { type: 'RICH_TEXT', value: '<p>元の本文</p>' },
    };

    const diffs = computeRestoreDiff({
      currentRecord,
      draftFields: {
        title: { type: 'SINGLE_LINE_TEXT', value: '編集後の件名' },
        unchanged: { type: 'SINGLE_LINE_TEXT', value: '同じ' },
        body: { type: 'RICH_TEXT', value: '<p>編集後の<b>本文</b></p>' },
      },
      condition: defaultScope,
      fieldLabels: new Map([
        ['title', '件名'],
        ['body', '本文'],
      ]),
    });

    expect(diffs).toEqual([
      {
        fieldCode: 'title',
        label: '件名',
        type: 'SINGLE_LINE_TEXT',
        currentPreview: '元の件名',
        draftPreview: '編集後の件名',
      },
      {
        fieldCode: 'body',
        label: '本文',
        type: 'RICH_TEXT',
        currentPreview: '元の本文',
        draftPreview: '編集後の 本文',
      },
    ]);
  });
});
