import { describe, expect, it } from 'vitest';
import {
  applyTemplateToRecord,
  extractTemplatePayload,
  type FormFieldsMap,
  filterTemplatableFormFields,
  isFieldValueEmpty,
  type RecordLike,
} from './template-engine';

const createSampleFormFields = (): FormFieldsMap =>
  ({
    title: { type: 'SINGLE_LINE_TEXT', code: 'title', label: '件名', expression: '' },
    auto_code: {
      type: 'SINGLE_LINE_TEXT',
      code: 'auto_code',
      label: '自動採番文字列',
      expression: 'title & "-" & amount',
    },
    amount: { type: 'NUMBER', code: 'amount', label: '金額' },
    due_date: { type: 'DATE', code: 'due_date', label: '期日' },
    start_time: { type: 'TIME', code: 'start_time', label: '開始時刻' },
    meeting_at: { type: 'DATETIME', code: 'meeting_at', label: '日時' },
    status_drop: {
      type: 'DROP_DOWN',
      code: 'status_drop',
      label: '区分',
      options: { 見積: { label: '見積', index: '0' }, 請求: { label: '請求', index: '1' } },
    },
    priority_radio: {
      type: 'RADIO_BUTTON',
      code: 'priority_radio',
      label: '優先度',
      options: { 高: { label: '高', index: '0' }, 低: { label: '低', index: '1' } },
    },
    tags: {
      type: 'CHECK_BOX',
      code: 'tags',
      label: 'タグ',
      options: { A: { label: 'A', index: '0' }, B: { label: 'B', index: '1' } },
    },
    assignees: { type: 'USER_SELECT', code: 'assignees', label: '担当者' },
    customer_code: {
      type: 'SINGLE_LINE_TEXT',
      code: 'customer_code',
      label: '顧客コード',
      lookup: {
        relatedApp: { app: '99', code: '' },
        relatedKeyField: 'code',
        fieldMappings: [{ field: 'customer_name', relatedField: 'name' }],
        lookupPickerFields: [],
        filterCond: '',
        sort: '',
      },
    },
    customer_name: { type: 'SINGLE_LINE_TEXT', code: 'customer_name', label: '顧客名' },
    items: {
      type: 'SUBTABLE',
      code: 'items',
      label: '明細',
      fields: {
        item_name: { type: 'SINGLE_LINE_TEXT', code: 'item_name', label: '品名' },
        qty: { type: 'NUMBER', code: 'qty', label: '数量' },
        tax_type: {
          type: 'RADIO_BUTTON',
          code: 'tax_type',
          label: '税区分',
          defaultValue: '',
          options: { 課税: { label: '課税', index: '0' }, 非課税: { label: '非課税', index: '1' } },
        },
        item_file: { type: 'FILE', code: 'item_file', label: '証憑' },
        subtotal: { type: 'CALC', code: 'subtotal', label: '小計' },
      },
    },
  }) as unknown as FormFieldsMap;

const createSampleRecord = (): RecordLike => ({
  $id: { type: '__ID__', value: '1' },
  record_no: { type: 'RECORD_NUMBER', value: '1' },
  calc_total: { type: 'CALC', value: '5000' },
  attachment: { type: 'FILE', value: [{ fileKey: 'abc' }] },
  title: { type: 'SINGLE_LINE_TEXT', value: '新規案件テンプレート' },
  auto_code: { type: 'SINGLE_LINE_TEXT', value: 'AUTO-1' },
  amount: { type: 'NUMBER', value: '50000' },
  due_date: { type: 'DATE', value: '2026-12-31' },
  start_time: { type: 'TIME', value: '09:30' },
  meeting_at: { type: 'DATETIME', value: '2026-12-31T09:30:00Z' },
  status_drop: { type: 'DROP_DOWN', value: '見積' },
  priority_radio: { type: 'RADIO_BUTTON', value: '高' },
  tags: { type: 'CHECK_BOX', value: ['A'] },
  assignees: { type: 'USER_SELECT', value: [{ code: 'tanaka', name: '田中' }] },
  customer_code: { type: 'SINGLE_LINE_TEXT', value: 'C-001' },
  customer_name: { type: 'SINGLE_LINE_TEXT', value: 'サンプル商事' },
  items: {
    type: 'SUBTABLE',
    value: [
      {
        id: '101',
        value: {
          item_name: { type: 'SINGLE_LINE_TEXT', value: '初期費用' },
          qty: { type: 'NUMBER', value: '1' },
          tax_type: { type: 'RADIO_BUTTON', value: '課税' },
          item_file: { type: 'FILE', value: [{ fileKey: 'f1' }] },
          subtotal: { type: 'CALC', value: '50000' },
        },
      },
    ],
  },
});

describe('template-engine', () => {
  it('filterTemplatableFormFields が読み取り専用・ルックアップコピー先・自動計算式付き文字列を除外する', () => {
    const filtered = filterTemplatableFormFields(createSampleFormFields());
    expect(filtered.title).toBeDefined();
    expect(filtered.customer_code).toBeDefined();
    expect(filtered.customer_name).toBeUndefined();
    expect(filtered.auto_code).toBeUndefined();
  });

  it('全フィールド抽出時に読み取り専用・自動計算式・disabled・ルックアップコピー先・サブテーブル行ID/CALC/FILEを除外する', () => {
    const formFields = createSampleFormFields();
    const record = createSampleRecord();
    if (record.due_date) {
      record.due_date.disabled = true;
    }

    const payload = extractTemplatePayload({
      record,
      scope: 'all',
      excludeFieldCodes: ['amount'],
      formFields,
    });

    expect(payload.scope).toBe('all');
    expect(payload.fields.$id).toBeUndefined();
    expect(payload.fields.record_no).toBeUndefined();
    expect(payload.fields.calc_total).toBeUndefined();
    expect(payload.fields.attachment).toBeUndefined();
    expect(payload.fields.customer_name).toBeUndefined(); // ルックアップコピー先
    expect(payload.fields.auto_code).toBeUndefined(); // 自動計算式付き文字列
    expect(payload.fields.due_date).toBeUndefined(); // disabled
    expect(payload.fields.amount).toBeUndefined(); // 除外指定
    expect(payload.fields.title).toEqual({
      type: 'SINGLE_LINE_TEXT',
      value: '新規案件テンプレート',
    });
    expect(payload.fields.items).toEqual({
      type: 'SUBTABLE',
      value: [
        {
          value: {
            item_name: { type: 'SINGLE_LINE_TEXT', value: '初期費用' },
            qty: { type: 'NUMBER', value: '1' },
            tax_type: { type: 'RADIO_BUTTON', value: '課税' },
          },
        },
      ],
    });
  });

  it('特定フィールドのみ抽出できる', () => {
    const payload = extractTemplatePayload({
      record: createSampleRecord(),
      scope: 'specific',
      targetFieldCodes: ['title', 'tags'],
      formFields: createSampleFormFields(),
    });

    expect(payload.scope).toBe('specific');
    expect(Object.keys(payload.fields)).toEqual(['title', 'tags']);
  });

  it('サブテーブル適用時に CALC / FILE / RADIO_BUTTON を含む全列を保持し、行IDなしで反映する', () => {
    const formFields = createSampleFormFields();
    const payload = extractTemplatePayload({
      record: createSampleRecord(),
      scope: 'all',
      formFields,
    });

    const emptyRecord: RecordLike = {
      title: { type: 'SINGLE_LINE_TEXT', value: '' },
      amount: { type: 'NUMBER', value: '' },
      due_date: { type: 'DATE', value: '' },
      start_time: { type: 'TIME', value: '' },
      meeting_at: { type: 'DATETIME', value: '' },
      status_drop: { type: 'DROP_DOWN', value: '' },
      priority_radio: { type: 'RADIO_BUTTON', value: '低' },
      tags: { type: 'CHECK_BOX', value: [] },
      assignees: { type: 'USER_SELECT', value: [] },
      customer_code: { type: 'SINGLE_LINE_TEXT', value: '' },
      customer_name: { type: 'SINGLE_LINE_TEXT', value: '' },
      items: {
        type: 'SUBTABLE',
        value: [
          {
            id: '999',
            value: {
              item_name: { type: 'SINGLE_LINE_TEXT', value: '' },
              qty: { type: 'NUMBER', value: '' },
              tax_type: { type: 'RADIO_BUTTON', value: '非課税' },
              item_file: { type: 'FILE', value: [] },
              subtotal: { type: 'CALC', value: '' },
            },
          },
        ],
      },
    };

    const result = applyTemplateToRecord({
      record: emptyRecord,
      payload,
      scope: 'all',
      overwriteMode: 'overwrite',
      formFields,
    });

    expect(result.record.title?.value).toBe('新規案件テンプレート');
    expect(result.record.customer_code?.value).toBe('C-001');
    expect(result.record.customer_code?.lookup).toBe(true);
    expect(result.record.customer_name?.value).toBe('');
    expect(result.record.items?.value).toEqual([
      {
        value: {
          item_name: { type: 'SINGLE_LINE_TEXT', value: '初期費用' },
          qty: { type: 'NUMBER', value: '1' },
          tax_type: { type: 'RADIO_BUTTON', value: '課税' },
          item_file: { type: 'FILE', value: [] },
          subtotal: { type: 'CALC', value: '' },
        },
      },
    ]);
  });

  it('ルックアップ元フィールドを空文字で上書きした際に lookup: CLEAR を設定する', () => {
    const formFields = createSampleFormFields();
    const record: RecordLike = {
      customer_code: { type: 'SINGLE_LINE_TEXT', value: 'C-001' },
    };

    const result = applyTemplateToRecord({
      record,
      payload: {
        version: 1,
        scope: 'specific',
        fields: {
          customer_code: { type: 'SINGLE_LINE_TEXT', value: '' },
        },
      },
      scope: 'all',
      overwriteMode: 'overwrite',
      formFields,
    });

    expect(result.record.customer_code?.value).toBe('');
    expect(result.record.customer_code?.lookup).toBe('CLEAR');
  });

  it('specific スコープで指定フィールドのみ反映し、他フィールドを変更しない', () => {
    const formFields = createSampleFormFields();
    const payload = extractTemplatePayload({
      record: createSampleRecord(),
      scope: 'all',
      formFields,
    });

    const target: RecordLike = {
      title: { type: 'SINGLE_LINE_TEXT', value: '既存タイトル' },
      amount: { type: 'NUMBER', value: '100' },
      tags: { type: 'CHECK_BOX', value: [] },
    };

    const result = applyTemplateToRecord({
      record: target,
      payload,
      scope: 'specific',
      targetFieldCodes: ['tags'],
      overwriteMode: 'overwrite',
      formFields,
    });

    expect(result.record.title?.value).toBe('既存タイトル');
    expect(result.record.amount?.value).toBe('100');
    expect(result.record.tags?.value).toEqual(['A']);
    expect(result.appliedFields).toEqual(['tags']);
  });

  it('emptyOnly モードでは既存値があるフィールドを保護し、空欄と実質空サブテーブルのみ埋める', () => {
    const formFields = createSampleFormFields();
    const payload = extractTemplatePayload({
      record: createSampleRecord(),
      scope: 'all',
      formFields,
    });

    const record: RecordLike = {
      title: { type: 'SINGLE_LINE_TEXT', value: 'ユーザー入力済み' },
      amount: { type: 'NUMBER', value: '' },
      items: {
        type: 'SUBTABLE',
        value: [
          {
            value: {
              item_name: { type: 'SINGLE_LINE_TEXT', value: '' },
              qty: { type: 'NUMBER', value: '' },
              tax_type: { type: 'RADIO_BUTTON', value: '' },
              item_file: { type: 'FILE', value: [] },
              subtotal: { type: 'CALC', value: '' },
            },
          },
        ],
      },
    };

    expect(record.items && isFieldValueEmpty(record.items)).toBe(true);

    const result = applyTemplateToRecord({
      record,
      payload,
      scope: 'all',
      overwriteMode: 'emptyOnly',
      formFields,
    });

    expect(result.record.title?.value).toBe('ユーザー入力済み');
    expect(result.record.amount?.value).toBe('50000');
    expect(result.record.items?.value).toHaveLength(1);
    expect(result.skippedFields).toContainEqual({ code: 'title', reason: 'not-empty' });
  });

  it('不正な選択肢・数値・日付・時刻・日時・disabled フィールドおよびプロトタイプ汚染キーを安全に防御する', () => {
    const formFields = createSampleFormFields();
    const record: RecordLike = {
      title: { type: 'SINGLE_LINE_TEXT', value: '保護', disabled: true },
      status_drop: { type: 'DROP_DOWN', value: '見積' },
      tags: { type: 'CHECK_BOX', value: [] },
      amount: { type: 'NUMBER', value: '' },
      due_date: { type: 'DATE', value: '' },
      start_time: { type: 'TIME', value: '' },
      meeting_at: { type: 'DATETIME', value: '' },
    };

    const result = applyTemplateToRecord({
      record,
      payload: {
        version: 1,
        scope: 'all',
        fields: {
          toString: { value: 'polluted' },
          constructor: { value: 'polluted' },
          title: { type: 'SINGLE_LINE_TEXT', value: '上書き不可' },
          status_drop: { type: 'DROP_DOWN', value: '存在しない選択肢' },
          tags: { type: 'CHECK_BOX', value: ['A', '無効タグ'] },
          amount: { type: 'NUMBER', value: 'not-a-number' },
          due_date: { type: 'DATE', value: '2026-02-30' },
          start_time: { type: 'TIME', value: '25:99' },
          meeting_at: { type: 'DATETIME', value: 'invalid-datetime' },
        },
      },
      scope: 'all',
      overwriteMode: 'overwrite',
      formFields,
    });

    expect((Object.prototype.toString as unknown as { value?: unknown }).value).toBeUndefined();
    expect(result.record.title?.value).toBe('保護');
    expect(result.record.status_drop?.value).toBe('見積');
    expect(result.record.tags?.value).toEqual(['A']);
    expect(result.record.amount?.value).toBe('');
    expect(result.record.due_date?.value).toBe('');
    expect(result.record.start_time?.value).toBe('');
    expect(result.record.meeting_at?.value).toBe('');
    expect(result.skippedFields).toContainEqual({ code: 'toString', reason: 'not-found' });
    expect(result.skippedFields).toContainEqual({ code: 'title', reason: 'readonly' });
    expect(result.skippedFields).toContainEqual({ code: 'amount', reason: 'invalid-value' });
    expect(result.skippedFields).toContainEqual({ code: 'due_date', reason: 'invalid-value' });
    expect(result.skippedFields).toContainEqual({ code: 'start_time', reason: 'invalid-value' });
    expect(result.skippedFields).toContainEqual({ code: 'meeting_at', reason: 'invalid-value' });
  });
});
