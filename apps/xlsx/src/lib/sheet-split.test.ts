import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  allocateUniqueSheetName,
  formatSplitDateValue,
  groupRecordsForSheets,
  isDateSplitFieldProperty,
  isMultiValueSplitFieldProperty,
  isSplittableFieldProperty,
  sanitizeSheetName,
} from './sheet-split';

const makeRecord = (id: string, fields: Record<string, unknown>): kintoneAPI.RecordData =>
  ({
    $id: { type: '__ID__', value: id },
    ...fields,
  }) as unknown as kintoneAPI.RecordData;

describe('sheet-split field classification', () => {
  it('excludes unsplittable and disabled system fields', () => {
    assert.equal(
      isSplittableFieldProperty({
        type: 'USER_SELECT',
        code: 'assignee',
        label: '担当者',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isSplittableFieldProperty({
        type: 'ORGANIZATION_SELECT',
        code: 'dept',
        label: '部署',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isSplittableFieldProperty({
        type: 'STATUS',
        code: 'ステータス',
        label: 'ステータス',
        enabled: true,
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isSplittableFieldProperty({
        type: 'STATUS',
        code: 'ステータス',
        label: 'ステータス',
        enabled: false,
      } as kintoneAPI.FieldProperty),
      false
    );
    assert.equal(
      isSplittableFieldProperty({
        type: 'CATEGORY',
        code: 'カテゴリー',
        label: 'カテゴリー',
        enabled: false,
      } as kintoneAPI.FieldProperty),
      false
    );

    for (const type of [
      'SUBTABLE',
      'FILE',
      'GROUP',
      'REFERENCE_TABLE',
      'MULTI_LINE_TEXT',
      'RICH_TEXT',
    ]) {
      assert.equal(
        isSplittableFieldProperty({
          type,
          code: 'f',
          label: 'F',
        } as unknown as kintoneAPI.FieldProperty),
        false
      );
    }
  });

  it('identifies date and multi-value split fields accurately', () => {
    assert.equal(
      isDateSplitFieldProperty({
        type: 'DATE',
        code: 'd',
        label: '日付',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isDateSplitFieldProperty({
        type: 'CREATED_TIME',
        code: 'ct',
        label: '作成日時',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isDateSplitFieldProperty({
        type: 'CALC',
        code: 'c1',
        label: '計算日付',
        format: 'DATE',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isDateSplitFieldProperty({
        type: 'CALC',
        code: 'c2',
        label: '計算数値',
        format: 'NUMBER',
      } as kintoneAPI.FieldProperty),
      false
    );

    assert.equal(
      isMultiValueSplitFieldProperty({
        type: 'USER_SELECT',
        code: 'u',
        label: '担当者',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isMultiValueSplitFieldProperty({
        type: 'ORGANIZATION_SELECT',
        code: 'o',
        label: '部署',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isMultiValueSplitFieldProperty({
        type: 'CHECK_BOX',
        code: 'cb',
        label: '区分',
      } as kintoneAPI.FieldProperty),
      true
    );
    assert.equal(
      isMultiValueSplitFieldProperty({
        type: 'DROP_DOWN',
        code: 'dd',
        label: 'ステータス',
      } as kintoneAPI.FieldProperty),
      false
    );
  });
});

describe('formatSplitDateValue', () => {
  it('formats DATE strings without timezone shift', () => {
    assert.equal(formatSplitDateValue('2025-04-01', 'DATE', 'yearMonth'), '2025-04');
    assert.equal(formatSplitDateValue('2025-04-01', 'DATE', 'year'), '2025');
    assert.equal(formatSplitDateValue('2025-04-01', 'DATE', 'date'), '2025-04-01');
    assert.equal(formatSplitDateValue('', 'DATE', 'yearMonth'), null);
  });

  it('formats DATETIME strings using local timezone', () => {
    const localDate = new Date(2025, 3, 1, 9, 30, 0); // 2025-04-01 09:30 local
    const iso = localDate.toISOString();
    assert.equal(formatSplitDateValue(iso, 'DATETIME', 'yearMonth'), '2025-04');
    assert.equal(formatSplitDateValue(iso, 'DATETIME', 'year'), '2025');
    assert.equal(formatSplitDateValue(iso, 'DATETIME', 'date'), '2025-04-01');
  });
});

describe('groupRecordsForSheets', () => {
  it('splits USER_SELECT records per assignee in split mode and deduplicates within a record', () => {
    const records = [
      makeRecord('1', {
        assignee: {
          type: 'USER_SELECT',
          value: [
            { code: 'sato', name: '佐藤' },
            { code: 'tanaka', name: '田中' },
            { code: 'sato', name: '佐藤' },
          ],
        },
      }),
      makeRecord('2', {
        assignee: {
          type: 'USER_SELECT',
          value: [{ code: 'tanaka', name: '田中' }],
        },
      }),
      makeRecord('3', {
        assignee: {
          type: 'USER_SELECT',
          value: [],
        },
      }),
    ];

    const groups = groupRecordsForSheets(records, {
      fieldCode: 'assignee',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'asc',
      emptyLabel: '未設定',
    });

    assert.deepEqual(
      groups.map((g) => ({
        label: g.label,
        ids: g.records.map((r) => (r.$id as { value: string }).value),
      })),
      [
        { label: '佐藤', ids: ['1'] },
        { label: '田中', ids: ['1', '2'] },
        { label: '未設定', ids: ['3'] },
      ]
    );
  });

  it('combines multi-value fields into a single sheet in join mode without duplicating records', () => {
    const records = [
      makeRecord('1', {
        dept: {
          type: 'ORGANIZATION_SELECT',
          value: [
            { code: 'sales', name: '営業部' },
            { code: 'dev', name: '開発部' },
          ],
        },
      }),
      makeRecord('2', {
        dept: {
          type: 'ORGANIZATION_SELECT',
          value: [{ code: 'sales', name: '営業部' }],
        },
      }),
    ];

    const groups = groupRecordsForSheets(records, {
      fieldCode: 'dept',
      dateUnit: 'yearMonth',
      multiValueMode: 'join',
      sortOrder: 'appearance',
      emptyLabel: '部署なし',
    });

    assert.deepEqual(
      groups.map((g) => ({ label: g.label, count: g.records.length })),
      [
        { label: '営業部, 開発部', count: 1 },
        { label: '営業部', count: 1 },
      ]
    );
  });

  it('keeps distinct users with the same display name as separate groups', () => {
    const records = [
      makeRecord('1', {
        assignee: { type: 'USER_SELECT', value: [{ code: 'yamada-1', name: '山田太郎' }] },
      }),
      makeRecord('2', {
        assignee: { type: 'USER_SELECT', value: [{ code: 'yamada-2', name: '山田太郎' }] },
      }),
    ];

    const groups = groupRecordsForSheets(records, {
      fieldCode: 'assignee',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'asc',
      emptyLabel: '未設定',
    });

    assert.equal(groups.length, 2);
    assert.equal(groups[0]?.label, '山田太郎');
    assert.equal(groups[1]?.label, '山田太郎');
  });

  it('groups DATE records by yearMonth and supports asc/desc/appearance sort with empty last', () => {
    const records = [
      makeRecord('1', { targetDate: { type: 'DATE', value: '2025-06-15' } }),
      makeRecord('2', { targetDate: { type: 'DATE', value: '' } }),
      makeRecord('3', { targetDate: { type: 'DATE', value: '2025-04-02' } }),
      makeRecord('4', { targetDate: { type: 'DATE', value: '2025-04-28' } }),
      makeRecord('5', { targetDate: { type: 'DATE', value: '2025-12-01' } }),
    ];

    const asc = groupRecordsForSheets(records, {
      fieldCode: 'targetDate',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'asc',
      emptyLabel: '日付未入力',
    });
    assert.deepEqual(
      asc.map((g) => g.label),
      ['2025-04', '2025-06', '2025-12', '日付未入力']
    );
    assert.equal(asc[0]?.records.length, 2);

    const desc = groupRecordsForSheets(records, {
      fieldCode: 'targetDate',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'desc',
      emptyLabel: '',
    });
    assert.deepEqual(
      desc.map((g) => g.label),
      ['2025-12', '2025-06', '2025-04', '未設定']
    );

    const appearance = groupRecordsForSheets(records, {
      fieldCode: 'targetDate',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'appearance',
      emptyLabel: '未設定',
    });
    assert.deepEqual(
      appearance.map((g) => g.label),
      ['2025-06', '未設定', '2025-04', '2025-12']
    );
  });

  it('groups STATUS, CREATOR, CHECK_BOX, and CALC(DATE) fields correctly', () => {
    const records = [
      makeRecord('1', {
        status: { type: 'STATUS', value: '進行中' },
        creator: { type: 'CREATOR', value: { code: 'u1', name: '鈴木' } },
        tags: { type: 'CHECK_BOX', value: ['重要', '急ぎ'] },
        calcDate: { type: 'CALC', value: '2025-09-10' },
      }),
      makeRecord('2', {
        status: { type: 'STATUS', value: '完了' },
        creator: { type: 'CREATOR', value: { code: 'u2', name: '高橋' } },
        tags: { type: 'CHECK_BOX', value: ['重要'] },
        calcDate: { type: 'CALC', value: '2025-09-25' },
      }),
    ];

    const byStatus = groupRecordsForSheets(records, {
      fieldCode: 'status',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'appearance',
      emptyLabel: '未設定',
    });
    assert.deepEqual(
      byStatus.map((g) => g.label),
      ['進行中', '完了']
    );

    const byCreator = groupRecordsForSheets(records, {
      fieldCode: 'creator',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'appearance',
      emptyLabel: '未設定',
    });
    assert.deepEqual(
      byCreator.map((g) => g.label),
      ['鈴木', '高橋']
    );

    const byTags = groupRecordsForSheets(records, {
      fieldCode: 'tags',
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'appearance',
      emptyLabel: '未設定',
    });
    assert.deepEqual(
      byTags.map((g) => ({ label: g.label, count: g.records.length })),
      [
        { label: '重要', count: 2 },
        { label: '急ぎ', count: 1 },
      ]
    );

    const byCalcDate = groupRecordsForSheets(records, {
      fieldCode: 'calcDate',
      property: {
        type: 'CALC',
        code: 'calcDate',
        label: '計算日',
        format: 'DATE',
      } as kintoneAPI.FieldProperty,
      dateUnit: 'yearMonth',
      multiValueMode: 'split',
      sortOrder: 'asc',
      emptyLabel: '未設定',
    });
    assert.deepEqual(
      byCalcDate.map((g) => ({ label: g.label, count: g.records.length })),
      [{ label: '2025-09', count: 2 }]
    );
  });
});

describe('sanitizeSheetName and allocateUniqueSheetName', () => {
  it('sanitizes forbidden characters, quotes, whitespace, and 31-char limit', () => {
    assert.equal(sanitizeSheetName('営業/東京:第一*課?[A]\\B'), '営業_東京_第一_課__A__B');
    assert.equal(sanitizeSheetName("  'quoted'  "), 'quoted');
    assert.equal(sanitizeSheetName('a\nb\tc'), 'a b c');
    assert.equal(sanitizeSheetName("'''"), 'Sheet');

    const longName = 'あ'.repeat(40);
    assert.equal(sanitizeSheetName(longName).length, 31);

    // Excel reserved sheet names
    assert.equal(sanitizeSheetName('History'), 'History_');
    assert.equal(sanitizeSheetName('history'), 'history_');
    assert.equal(sanitizeSheetName('履歴'), '履歴_');

    // Surrogate pair boundary at 31 UTF-16 code units must not leave a lone high surrogate
    const withEmojiAtBoundary = `${'a'.repeat(30)}🔥`;
    const sanitizedEmoji = sanitizeSheetName(withEmojiAtBoundary);
    assert.equal(sanitizedEmoji, 'a'.repeat(30));
    assert.equal(sanitizedEmoji.length, 30);

    const withSurrogateKanji = `${'あ'.repeat(30)}𠮷`;
    assert.equal(sanitizeSheetName(withSurrogateKanji), 'あ'.repeat(30));
  });

  it('allocates case-insensitively unique sheet names within 31 chars', () => {
    const used = new Set<string>();
    assert.equal(allocateUniqueSheetName('Sales', used), 'Sales');
    assert.equal(allocateUniqueSheetName('sales', used), 'sales_2');
    assert.equal(allocateUniqueSheetName('SALES', used), 'SALES_3');

    // Reserved names deduplicate cleanly
    assert.equal(allocateUniqueSheetName('History', used), 'History_');
    assert.equal(allocateUniqueSheetName('history', used), 'history__2');
    assert.equal(allocateUniqueSheetName('履歴', used), '履歴_');
    assert.equal(allocateUniqueSheetName('履歴', used), '履歴__2');

    // Surrogate pair boundary during suffix truncation must not leave a lone high surrogate
    const emojiBase = `${'a'.repeat(28)}🔥x`; // 31 UTF-16 units; 29-char slice would cut 🔥 in half
    const em1 = allocateUniqueSheetName(emojiBase, used);
    const em2 = allocateUniqueSheetName(emojiBase, used);
    assert.equal(em1, emojiBase);
    assert.equal(em2, `${'a'.repeat(28)}_2`);
    assert.equal(em2.length <= 31, true);

    // Sanitization collisions
    assert.equal(allocateUniqueSheetName('営業/東京', used), '営業_東京');
    assert.equal(allocateUniqueSheetName('営業:東京', used), '営業_東京_2');

    // Long name truncation collisions
    const long1 = `${'A'.repeat(30)}1`;
    const long2 = `${'A'.repeat(30)}2`;
    const long3 = `${'A'.repeat(30)}3`;
    const name1 = allocateUniqueSheetName(long1, used);
    const name2 = allocateUniqueSheetName(long2, used);
    const name3 = allocateUniqueSheetName(long3, used);
    assert.equal(name1.length, 31);
    assert.equal(name2.length, 31);
    assert.equal(name3.length, 31);
    assert.notEqual(name1.toLowerCase(), name2.toLowerCase());
    assert.notEqual(name2.toLowerCase(), name3.toLowerCase());

    // Exact 31-char collisions
    const exact1 = 'X'.repeat(31);
    const exact2 = 'X'.repeat(31);
    const e1 = allocateUniqueSheetName(exact1, used);
    const e2 = allocateUniqueSheetName(exact2, used);
    assert.equal(e1, 'X'.repeat(31));
    assert.equal(e2, `${'X'.repeat(29)}_2`);
    assert.equal(e2.length, 31);
  });
});
