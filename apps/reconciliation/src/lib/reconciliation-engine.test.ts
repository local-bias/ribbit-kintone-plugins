import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import {
  createCompareField,
  createKeyMapping,
  getNewCondition,
  type PluginCondition,
} from '@/schema/plugin-config';
import { extractFieldText, parseDateToUtcDayMs, reconcileRecords } from './reconciliation-engine';
import { buildHistorySummaryText, buildWritebackPayloads } from './reconciliation-save';

const makeRecord = (id: string, fields: Record<string, unknown>): kintoneAPI.RecordData => {
  const rec: Record<string, { type: string; value: unknown }> = {
    $id: { type: '__ID__', value: id },
  };
  for (const [k, v] of Object.entries(fields)) {
    rec[k] = { type: 'SINGLE_LINE_TEXT', value: v };
  }
  return rec as unknown as kintoneAPI.RecordData;
};

const baseCondition = (): PluginCondition => ({
  ...getNewCondition(),
  name: '売掛金・入金突合',
  viewId: '1',
  sourceLabel: '売掛金',
  targetAppId: '20',
  targetLabel: '入金',
  keyMappings: [
    {
      ...createKeyMapping(),
      id: 'k1',
      sourceFieldCode: 'invoice_no',
      targetFieldCode: 'invoice_no',
    },
  ],
  compareFields: [
    {
      ...createCompareField(),
      id: 'c_amount',
      label: '金額',
      sourceFieldCode: 'amount',
      targetFieldCode: 'paid_amount',
      compareType: 'number',
      numberToleranceMode: 'absolute',
      numberToleranceValue: 500,
      aggregation: 'sum',
    },
  ],
});

describe('reconcileRecords', () => {
  it('売掛金1件 vs 分割入金2件の合算・絶対許容誤差・片側のみを正確に判定する', () => {
    const condition = baseCondition();
    const sourceRecords = [
      makeRecord('1', { invoice_no: 'INV-001', amount: '100000' }), // 完全一致（分割入金合計 100000）
      makeRecord('2', { invoice_no: 'INV-002', amount: '50000' }), // 振込手数料差 440円 → 許容誤差内（±500円）
      makeRecord('3', { invoice_no: 'INV-003', amount: '80000' }), // 差異 5000円 → 値不一致
      makeRecord('4', { invoice_no: 'INV-004', amount: '30000' }), // 入金なし → 照合元のみ
    ];
    const targetRecords = [
      makeRecord('101', { invoice_no: 'INV-001', paid_amount: '60000' }),
      makeRecord('102', { invoice_no: 'INV-001', paid_amount: '40000' }),
      makeRecord('103', { invoice_no: 'INV-002', paid_amount: '49560' }),
      makeRecord('104', { invoice_no: 'INV-003', paid_amount: '75000' }),
      makeRecord('105', { invoice_no: 'INV-999', paid_amount: '12000' }), // 売掛なし → 照合先のみ
    ];

    const result = reconcileRecords({
      condition,
      sourceRecords,
      targetRecords,
      executedAt: '2026-12-04T01:00:00.000Z',
    });

    expect(result.totalKeys).toBe(5);
    expect(result.counts.matched).toBe(1);
    expect(result.counts.withinTolerance).toBe(1);
    expect(result.counts.valueMismatch).toBe(1);
    expect(result.counts.sourceOnly).toBe(1);
    expect(result.counts.targetOnly).toBe(1);
    expect(result.counts.discrepancyTotal).toBe(3);
    expect(result.matchRate).toBe(40); // (1 + 1) / 5 * 100

    const row1 = result.rows.find((r) => r.displayKeys[0]?.value === 'INV-001');
    expect(row1?.status).toBe('matched');
    expect(row1?.targetRecords).toHaveLength(2);
    expect(row1?.fieldDiffs[0]?.diffNumber).toBe(0);

    const row2 = result.rows.find((r) => r.displayKeys[0]?.value === 'INV-002');
    expect(row2?.status).toBe('within_tolerance');
    expect(row2?.fieldDiffs[0]?.diffNumber).toBe(440);

    const row3 = result.rows.find((r) => r.displayKeys[0]?.value === 'INV-003');
    expect(row3?.status).toBe('value_mismatch');
    expect(row3?.fieldDiffs[0]?.diffNumber).toBe(5000);

    // 数値サマリー検証: source計 260,000 / target計 236,560 / 純差異 +23,440
    expect(result.fieldSummaries[0]?.sourceTotal).toBe(260000);
    expect(result.fieldSummaries[0]?.targetTotal).toBe(236560);
    expect(result.fieldSummaries[0]?.netDiffTotal).toBe(23440);
  });

  it('比率許容誤差（%）および一時オーバーライドが正しく動作する', () => {
    const condition = baseCondition();
    const firstField = condition.compareFields[0];
    if (firstField) {
      firstField.numberToleranceMode = 'percentage';
      firstField.numberToleranceValue = 1; // 1%
    }

    const sourceRecords = [makeRecord('1', { invoice_no: 'A', amount: '10000' })];
    const targetRecords = [makeRecord('10', { invoice_no: 'A', paid_amount: '9850' })]; // 1.5% 差

    const strict = reconcileRecords({ condition, sourceRecords, targetRecords });
    expect(strict.rows[0]?.status).toBe('value_mismatch');

    const relaxed = reconcileRecords({
      condition,
      sourceRecords,
      targetRecords,
      toleranceOverrides: {
        c_amount: { numberToleranceMode: 'percentage', numberToleranceValue: 2 },
      },
    });
    expect(relaxed.rows[0]?.status).toBe('within_tolerance');
  });

  it('日付許容日数（±日）とテキスト表記ゆれ（全半角・空白・大小）を正しく評価する', () => {
    const condition: PluginCondition = {
      ...baseCondition(),
      compareFields: [
        {
          ...createCompareField(),
          id: 'c_date',
          label: '納品日',
          sourceFieldCode: 'order_date',
          targetFieldCode: 'delivery_date',
          compareType: 'date',
          dateToleranceDays: 3,
        },
        {
          ...createCompareField(),
          id: 'c_text',
          label: '品名',
          sourceFieldCode: 'item_name',
          targetFieldCode: 'item_name',
          compareType: 'text',
          ignoreCase: true,
          ignoreWhitespace: true,
          ignoreWidth: true,
        },
      ],
    };

    const sourceRecords = [
      makeRecord('1', { invoice_no: 'P-1', order_date: '2026-04-01', item_name: 'ABC  商品' }),
      makeRecord('2', { invoice_no: 'P-2', order_date: '2026-04-01', item_name: '商品A' }),
    ];
    const targetRecords = [
      makeRecord('11', {
        invoice_no: 'P-1',
        delivery_date: '2026-04-04',
        item_name: 'ａｂｃ 商品',
      }),
      makeRecord('12', { invoice_no: 'P-2', delivery_date: '2026-04-10', item_name: '商品A' }),
    ];

    const result = reconcileRecords({ condition, sourceRecords, targetRecords });
    expect(result.rows[0]?.status).toBe('within_tolerance');
    expect(result.rows[0]?.fieldDiffs[0]?.diffDays).toBe(-3);
    expect(result.rows[0]?.fieldDiffs[1]?.status).toBe('within_tolerance');

    expect(result.rows[1]?.status).toBe('value_mismatch');
    expect(result.rows[1]?.fieldDiffs[0]?.diffDays).toBe(-9);
  });

  it('空キーのレコード同士は誤って結合されず独立した不一致行になる', () => {
    const condition = baseCondition();
    const sourceRecords = [makeRecord('1', { invoice_no: '', amount: '1000' })];
    const targetRecords = [makeRecord('2', { invoice_no: '', paid_amount: '1000' })];

    const result = reconcileRecords({ condition, sourceRecords, targetRecords });
    expect(result.totalKeys).toBe(2);
    expect(result.counts.sourceOnly).toBe(1);
    expect(result.counts.targetOnly).toBe(1);
    expect(result.rows.every((r) => r.hasEmptyKey)).toBe(true);
  });

  it('duplicateKeyMode が detect_duplicate のとき重複キーを検出する', () => {
    const condition = { ...baseCondition(), duplicateKeyMode: 'detect_duplicate' as const };
    const sourceRecords = [
      makeRecord('1', { invoice_no: 'EMP-01', amount: '160' }),
      makeRecord('2', { invoice_no: 'EMP-01', amount: '160' }),
    ];
    const targetRecords = [makeRecord('10', { invoice_no: 'EMP-01', paid_amount: '320' })];

    const result = reconcileRecords({ condition, sourceRecords, targetRecords });
    expect(result.rows[0]?.status).toBe('duplicate_key');
    expect(result.counts.duplicateKey).toBe(1);
    expect(result.counts.discrepancyTotal).toBe(1);
  });

  it('複合キーとキー正規化（全半角・前後空白・大文字小文字）で突合できる', () => {
    const condition: PluginCondition = {
      ...baseCondition(),
      keyMappings: [
        { id: 'k1', sourceFieldCode: 'emp_id', targetFieldCode: 'emp_id' },
        { id: 'k2', sourceFieldCode: 'month', targetFieldCode: 'month' },
      ],
      keyNormalization: { trim: true, ignoreCase: true, normalizeWidth: true },
      compareFields: [],
    };
    const sourceRecords = [makeRecord('1', { emp_id: ' emp-001 ', month: '２０２６-０４' })];
    const targetRecords = [makeRecord('2', { emp_id: 'EMP-001', month: '2026-04' })];

    const result = reconcileRecords({ condition, sourceRecords, targetRecords });
    expect(result.totalKeys).toBe(1);
    expect(result.counts.matched).toBe(1);
  });

  it('buildWritebackPayloads と buildHistorySummaryText が正しく出力を生成する', () => {
    const condition: PluginCondition = {
      ...baseCondition(),
      writeback: {
        enabled: true,
        statusFieldCode: 'recon_status',
        diffFieldCode: 'recon_diff',
        reconciledAtFieldCode: 'recon_at',
        labelMatched: '一致',
        labelWithinTolerance: '許容誤差内',
        labelMismatch: '不一致',
        labelSourceOnly: '未入金',
        labelDuplicate: '重複',
      },
    };
    const sourceRecords = [
      makeRecord('1', { invoice_no: 'INV-1', amount: '10000' }),
      makeRecord('2', { invoice_no: 'INV-2', amount: '20000' }),
    ];
    const targetRecords = [
      makeRecord('10', { invoice_no: 'INV-1', paid_amount: '10000' }),
      makeRecord('11', { invoice_no: 'INV-2', paid_amount: '15000' }),
    ];
    const result = reconcileRecords({
      condition,
      sourceRecords,
      targetRecords,
      executedAt: '2026-12-04T00:00:00.000Z',
    });

    const payloads = buildWritebackPayloads({
      condition,
      rows: result.rows,
      executedAt: result.executedAt,
      scope: 'discrepancies_only',
      sourceFormFields: [{ code: 'recon_at', type: 'DATETIME' } as kintoneAPI.FieldProperty],
    });
    expect(payloads).toHaveLength(1);
    expect(payloads[0]?.id).toBe('2');
    expect(payloads[0]?.record.recon_status?.value).toBe('不一致');
    expect(payloads[0]?.record.recon_diff?.value).toBe('5000');
    expect(payloads[0]?.record.recon_at?.value).toBe('2026-12-04T00:00:00.000Z');

    const summary = buildHistorySummaryText(result, '売掛金', '入金');
    expect(summary).toContain('INV-2');
    expect(summary).toContain('不一致合計: 1件');
  });

  it('extractFieldText と parseDateToUtcDayMs がエッジケースを安全に処理する', () => {
    const rec = makeRecord('1', {
      users: [
        { code: 'u1', name: '山田太郎' },
        { code: 'u2', name: '佐藤花子' },
      ],
      creator: { code: 'admin', name: '管理者' },
    });
    expect(extractFieldText(rec, 'users')).toBe('山田太郎, 佐藤花子');
    expect(extractFieldText(rec, 'creator')).toBe('管理者');
    expect(parseDateToUtcDayMs('2026-02-30')).toBeNull(); // 存在しない日付
    expect(parseDateToUtcDayMs('2026-04-01')).toBe(Date.UTC(2026, 3, 1));
  });

  it('レビュー指摘のエッジケース（非数値・複数数値項目・0%許容誤差・不正日付・一時調整サマリー）を正しく処理する', () => {
    const condition: PluginCondition = {
      ...baseCondition(),
      compareFields: [
        {
          ...createCompareField(),
          id: 'c_amount',
          label: '金額',
          sourceFieldCode: 'amount',
          targetFieldCode: 'paid_amount',
          compareType: 'number',
          numberToleranceMode: 'percentage',
          numberToleranceValue: 0,
        },
        {
          ...createCompareField(),
          id: 'c_qty',
          label: '数量',
          sourceFieldCode: 'qty',
          targetFieldCode: 'qty',
          compareType: 'number',
          numberToleranceMode: 'none',
          numberToleranceValue: 0,
        },
        {
          ...createCompareField(),
          id: 'c_date',
          label: '日付',
          sourceFieldCode: 'dt',
          targetFieldCode: 'dt',
          compareType: 'date',
          dateToleranceDays: 0,
        },
      ],
    };

    const sourceRecords = [
      // 1番目数値が両方空・2番目数値に差異5あり → primaryNumericDiff は 2番目(5)へフォールバックせず 0
      makeRecord('1', { invoice_no: 'K1', amount: '', qty: '10', dt: '' }),
      // 双方異なる非数値テキスト・2番目数値に差異3あり → primaryNumericDiff は null（2番目へフォールバックしない）
      makeRecord('2', { invoice_no: 'K2', amount: 'abc', qty: '4', dt: 'invalid-a' }),
      // 巨大数値で 0% 許容誤差 → 差 1 は mismatch（within_tolerance に誤判定されない）
      makeRecord('3', { invoice_no: 'K3', amount: '100000000000', qty: '1', dt: '2026-04-01' }),
    ];
    const targetRecords = [
      makeRecord('11', { invoice_no: 'K1', paid_amount: '', qty: '5', dt: '' }),
      makeRecord('12', { invoice_no: 'K2', paid_amount: 'xyz', qty: '1', dt: 'invalid-b' }),
      makeRecord('13', {
        invoice_no: 'K3',
        paid_amount: '99999999999',
        qty: '1',
        dt: '2026-04-01',
      }),
    ];

    const result = reconcileRecords({ condition, sourceRecords, targetRecords });

    const r1 = result.rows.find((r) => r.displayKeys[0]?.value === 'K1');
    expect(r1?.primaryNumericDiff).toBe(0);
    expect(r1?.fieldDiffs[2]?.diffDays).toBeNull();

    const r2 = result.rows.find((r) => r.displayKeys[0]?.value === 'K2');
    expect(r2?.status).toBe('value_mismatch');
    expect(r2?.primaryNumericDiff).toBeNull();
    expect(r2?.fieldDiffs[0]?.status).toBe('mismatch');
    expect(r2?.fieldDiffs[2]?.diffDays).toBeNull();

    const r3 = result.rows.find((r) => r.displayKeys[0]?.value === 'K3');
    expect(r3?.status).toBe('value_mismatch');

    const summary = buildHistorySummaryText(result, '売掛金', '入金', true);
    expect(summary).toContain('画面で一時調整あり');
  });
});
