import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { getNewCondition } from '@/schema/plugin-config';
import { buildExtractionTarget } from './field-schema';
import { resolveOcrMediaType } from './file-processor';
import { buildOcrSystemPrompt, buildOcrUserPrompt, parseOcrJsonResponse } from './prompt';
import {
  applyPlanToFormRecord,
  buildApplyPlan,
  buildRestUpdatePayload,
  normalizeValueForField,
} from './value-normalizer';

const sampleProperties: kintoneAPI.FieldProperties = {
  company: {
    type: 'SINGLE_LINE_TEXT',
    code: 'company',
    label: '会社名',
    noLabel: false,
    required: false,
    minLength: '',
    maxLength: '',
    expression: '',
    hideExpression: false,
    unique: false,
    defaultValue: '',
  },
  total: {
    type: 'NUMBER',
    code: 'total',
    label: '合計金額',
    noLabel: false,
    required: false,
    minValue: '',
    maxValue: '',
    digit: false,
    unique: false,
    defaultValue: '',
    displayScale: '',
    unit: '円',
    unitPosition: 'AFTER',
  },
  issue_date: {
    type: 'DATE',
    code: 'issue_date',
    label: '発行日',
    noLabel: false,
    required: false,
    unique: false,
    defaultValue: '',
    defaultNowValue: false,
  },
  category: {
    type: 'DROP_DOWN',
    code: 'category',
    label: '区分',
    noLabel: false,
    required: false,
    defaultValue: '',
    options: {
      請求書: { label: '請求書', index: '0' },
      領収書: { label: '領収書', index: '1' },
    },
  },
  tags: {
    type: 'CHECK_BOX',
    code: 'tags',
    label: 'タグ',
    noLabel: false,
    required: false,
    defaultValue: [],
    align: 'HORIZONTAL',
    options: {
      インボイス対応: { label: 'インボイス対応', index: '0' },
      軽減税率: { label: '軽減税率', index: '1' },
    },
  },
  attachment: {
    type: 'FILE',
    code: 'attachment',
    label: '添付ファイル',
    noLabel: false,
    required: false,
    thumbnailSize: '150',
  },
  items: {
    type: 'SUBTABLE',
    code: 'items',
    label: '明細',
    noLabel: false,
    fields: {
      item_name: {
        type: 'SINGLE_LINE_TEXT',
        code: 'item_name',
        label: '品名',
        noLabel: false,
        required: false,
        minLength: '',
        maxLength: '',
        expression: '',
        hideExpression: false,
        unique: false,
        defaultValue: '',
      },
      amount: {
        type: 'NUMBER',
        code: 'amount',
        label: '金額',
        noLabel: false,
        required: false,
        minValue: '',
        maxValue: '',
        digit: false,
        unique: false,
        defaultValue: '',
        displayScale: '',
        unit: '',
        unitPosition: 'BEFORE',
      },
    },
  },
};

describe('OCR field schema & file media type', () => {
  it('自動マッピングモードでは書き込み可能フィールドとサブテーブルのみ抽出し除外設定を反映する', () => {
    const condition = {
      ...getNewCondition(),
      executionMode: 'auto' as const,
      autoMapping: {
        includeSubtables: true,
        excludedFieldCodes: ['tags'],
      },
    };
    const target = buildExtractionTarget(condition, sampleProperties);
    expect(target.fields.map((f) => f.code)).toEqual([
      'company',
      'total',
      'issue_date',
      'category',
    ]);
    expect(target.subtables).toHaveLength(1);
    expect(target.subtables[0]?.columns.map((c) => c.code)).toEqual(['item_name', 'amount']);
  });

  it('指定フィールドモードでは指定したフィールド・サブテーブル列とヒントのみを抽出する', () => {
    const condition = {
      ...getNewCondition(),
      executionMode: 'specified' as const,
      specifiedFields: [
        { id: '1', fieldCode: 'company', instruction: '請求元の会社名' },
        { id: '2', fieldCode: 'attachment', instruction: '非書き込み型は無視される' },
      ],
      specifiedSubtables: [
        {
          id: 't1',
          tableCode: 'items',
          instruction: '全明細',
          columns: [{ id: 'c1', fieldCode: 'item_name', instruction: '商品名' }],
        },
      ],
    };
    const target = buildExtractionTarget(condition, sampleProperties);
    expect(target.fields).toHaveLength(1);
    expect(target.fields[0]).toMatchObject({ code: 'company', instruction: '請求元の会社名' });
    expect(target.subtables).toHaveLength(1);
    expect(target.subtables[0]?.columns.map((c) => c.code)).toEqual(['item_name']);
    expect(target.subtables[0]?.allColumns.map((c) => c.code)).toEqual(['item_name', 'amount']);
  });

  it('MIMEタイプおよび拡張子フォールバックで画像・PDFを判定する', () => {
    expect(resolveOcrMediaType('image/png', 'a.png')).toBe('image/png');
    expect(resolveOcrMediaType('application/pdf', 'invoice.pdf')).toBe('application/pdf');
    expect(resolveOcrMediaType('application/octet-stream', 'scan.JPG')).toBe('image/jpeg');
    expect(resolveOcrMediaType('text/plain', 'memo.txt')).toBeNull();
  });
});

describe('OCR prompt & JSON response parser', () => {
  it('コードフェンスや前置き付きレスポンスから安全にJSONをパースする', () => {
    const raw = `抽出結果はこちらです。
\`\`\`json
{
  "fields": { "company": "株式会社テスト", "total": "¥12,800" },
  "subtables": { "items": [{ "item_name": "開発費", "amount": 12800 }] },
  "notes": "税込金額を採用"
}
\`\`\``;
    const parsed = parseOcrJsonResponse(raw);
    expect(parsed).toEqual({
      fields: { company: '株式会社テスト', total: '¥12,800' },
      subtables: { items: [{ item_name: '開発費', amount: 12800 }] },
      notes: '税込金額を採用',
    });
  });

  it('プロンプトにスキーマ情報とモードが含まれる', () => {
    const condition = getNewCondition();
    const target = buildExtractionTarget(condition, sampleProperties);
    const sys = buildOcrSystemPrompt({
      executionMode: 'auto',
      additionalSystemPrompt: '金額は税込',
      customPrompt: '請求書向け',
    });
    const user = buildOcrUserPrompt(target, 'invoice.pdf');
    expect(sys).toContain('AUTO-MAPPING');
    expect(sys).toContain('金額は税込');
    expect(sys).toContain('請求書向け');
    expect(user).toContain('invoice.pdf');
    expect(user).toContain('"code": "company"');
  });
});

describe('OCR value normalization & record apply', () => {
  it('各フィールド型に合わせて値を正規化し不正値を除外する', () => {
    expect(
      normalizeValueForField('￥12,800円', { code: 'total', label: '合計', type: 'NUMBER' })
    ).toBe('12800');
    expect(
      normalizeValueForField('not-a-number', { code: 'total', label: '合計', type: 'NUMBER' })
    ).toBeNull();
    expect(
      normalizeValueForField('2026年12月5日', { code: 'd', label: '日付', type: 'DATE' })
    ).toBe('2026-12-05');
    expect(
      normalizeValueForField('2026-02-30', { code: 'd', label: '日付', type: 'DATE' })
    ).toBeNull();
    expect(normalizeValueForField('9:5', { code: 't', label: '時刻', type: 'TIME' })).toBe('09:05');
    expect(
      normalizeValueForField('請求書', {
        code: 'cat',
        label: '区分',
        type: 'DROP_DOWN',
        options: ['請求書', '領収書'],
      })
    ).toBe('請求書');
    expect(
      normalizeValueForField('存在しない選択肢', {
        code: 'cat',
        label: '区分',
        type: 'DROP_DOWN',
        options: ['請求書', '領収書'],
      })
    ).toBeNull();
    expect(
      normalizeValueForField(['インボイス対応', '未知'], {
        code: 'tags',
        label: 'タグ',
        type: 'CHECK_BOX',
        options: ['インボイス対応', '軽減税率'],
      })
    ).toEqual(['インボイス対応']);
  });

  it('buildApplyPlan と applyPlanToFormRecord / buildRestUpdatePayload が正しく動作する', () => {
    const condition = {
      ...getNewCondition(),
      overwritePolicy: 'empty-only' as const,
      subtablePolicy: 'replace' as const,
    };
    const target = buildExtractionTarget(condition, sampleProperties);
    const currentRecord = {
      company: { type: 'SINGLE_LINE_TEXT', value: '既存の会社名' },
      total: { type: 'NUMBER', value: '' },
      issue_date: { type: 'DATE', value: '' },
      items: { type: 'SUBTABLE', value: [] },
    } as unknown as kintoneAPI.RecordData;

    const plan = buildApplyPlan({
      fileName: 'invoice.png',
      ocr: {
        fields: {
          company: '株式会社ニュー',
          total: '¥55,000',
          issue_date: '2026/12/19',
        },
        subtables: {
          items: [{ item_name: 'コンサル費', amount: '50,000' }],
        },
        notes: '',
      },
      target,
      record: currentRecord,
      condition,
    });

    const companyPlan = plan.fields.find((f) => f.code === 'company');
    const totalPlan = plan.fields.find((f) => f.code === 'total');
    expect(companyPlan?.defaultSelected).toBe(false);
    expect(totalPlan?.defaultSelected).toBe(true);
    expect(totalPlan?.extractedValue).toBe('55000');

    const selectedFields = new Set(plan.fields.filter((f) => f.defaultSelected).map((f) => f.code));
    const selectedTables = new Set(
      plan.subtables.filter((t) => t.defaultSelected).map((t) => t.code)
    );

    const rest = buildRestUpdatePayload({
      record: currentRecord,
      plan,
      selectedFieldCodes: selectedFields,
      selectedTableCodes: selectedTables,
      condition,
    });
    expect(rest.appliedCount).toBe(3);
    expect(rest.payload.company).toBeUndefined();
    expect(rest.payload.total).toEqual({ value: '55000' });
    expect(rest.payload.issue_date).toEqual({ value: '2026-12-19' });

    const { appliedCount } = applyPlanToFormRecord({
      record: currentRecord,
      plan,
      selectedFieldCodes: selectedFields,
      selectedTableCodes: selectedTables,
      condition,
    });
    expect(appliedCount).toBe(3);
    expect(currentRecord.company?.value).toBe('既存の会社名');
    expect(currentRecord.total?.value).toBe('55000');
    expect(currentRecord.issue_date?.value).toBe('2026-12-19');
    const subtableRows = (currentRecord.items as kintoneAPI.field.Subtable).value;
    expect(subtableRows).toHaveLength(1);
    expect('id' in (subtableRows[0] ?? {})).toBe(false);
  });

  it('自動計算式付き文字列やルックアップ元・コピー先を抽出対象から除外する', () => {
    const propsWithReadonly = {
      ...sampleProperties,
      calc_text: {
        ...sampleProperties.company,
        code: 'calc_text',
        label: '自動結合',
        expression: 'company & total',
      },
      customer_lookup: {
        ...sampleProperties.company,
        code: 'customer_lookup',
        label: '顧客ルックアップ',
        lookup: {
          relatedApp: { app: '99', code: '' },
          relatedKeyField: 'code',
          fieldMappings: [{ field: 'copied_address', relatedField: 'address' }],
          lookupPickerFields: [],
          filterCond: '',
          sort: '',
        },
      },
      copied_address: {
        ...sampleProperties.company,
        code: 'copied_address',
        label: 'コピー先住所',
      },
    } as unknown as kintoneAPI.FieldProperties;

    const target = buildExtractionTarget(getNewCondition(), propsWithReadonly);
    const codes = target.fields.map((f) => f.code);
    expect(codes).not.toContain('calc_text');
    expect(codes).not.toContain('customer_lookup');
    expect(codes).not.toContain('copied_address');
    expect(codes).toContain('company');
  });

  it('詳細画面のサブテーブル追記モードでは既存行を { id } のみ送信する', () => {
    const condition = {
      ...getNewCondition(),
      subtablePolicy: 'append' as const,
    };
    const target = buildExtractionTarget(condition, sampleProperties);
    const currentRecord = {
      items: {
        type: 'SUBTABLE',
        value: [
          {
            id: '101',
            value: {
              item_name: { type: 'SINGLE_LINE_TEXT', value: '既存行' },
              amount: { type: 'NUMBER', value: '1000' },
            },
          },
        ],
      },
    } as unknown as kintoneAPI.RecordData;

    const plan = buildApplyPlan({
      fileName: 'add.png',
      ocr: {
        fields: {},
        subtables: { items: [{ item_name: '追加行', amount: '2000' }] },
        notes: null,
      },
      target,
      record: currentRecord,
      condition,
    });

    const rest = buildRestUpdatePayload({
      record: currentRecord,
      plan,
      selectedFieldCodes: new Set(),
      selectedTableCodes: new Set(['items']),
      condition,
    });
    expect(rest.payload.items).toEqual({
      value: [
        { id: '101' },
        { value: { item_name: { value: '追加行' }, amount: { value: '2000' } } },
      ],
    });
  });

  it('RICH_TEXT のHTMLエスケープ、DATETIME の厳格検証、JSON の null/スキーマ外検証が正しく機能する', () => {
    expect(
      normalizeValueForField('<script>alert(1)</script>\n税込 & 確認', {
        code: 'note',
        label: '備考',
        type: 'RICH_TEXT',
      })
    ).toBe('&lt;script&gt;alert(1)&lt;/script&gt;<br>税込 &amp; 確認');

    expect(
      normalizeValueForField('Order 1', { code: 'dt', label: '日時', type: 'DATETIME' })
    ).toBeNull();
    expect(
      normalizeValueForField('2026-12-19', { code: 'dt', label: '日時', type: 'DATETIME' })
    ).toBeNull();
    expect(
      normalizeValueForField('2026-12-19T15:30:00+09:00', {
        code: 'dt',
        label: '日時',
        type: 'DATETIME',
      })
    ).toBe('2026-12-19T06:30:00.000Z');

    expect(parseOcrJsonResponse('{"fields":{"company":"A"},"subtables":{"items":null}}')).toEqual({
      fields: { company: 'A' },
      subtables: { items: [] },
      notes: null,
    });
    expect(parseOcrJsonResponse('{"error":"unexpected"}')).toBeNull();
  });
});
