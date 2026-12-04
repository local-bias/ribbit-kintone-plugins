import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { createCompareField, createKeyMapping, getNewCondition } from '@/schema/plugin-config';
import { buildReconciliationCsv, escapeCsvCell } from './reconciliation-csv';
import { reconcileRecords } from './reconciliation-engine';

describe('reconciliation-csv', () => {
  it('escapeCsvCell は数式インジェクション文字を無害化し、純粋な負数はそのまま維持する', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('\n=1+1')).toBe('"\'\n=1+1"');
    expect(escapeCsvCell('-1200')).toBe('-1200');
    expect(escapeCsvCell('a,b"c')).toBe('"a,b""c"');
  });

  it('buildReconciliationCsv は BOM 付き UTF-8 CSV を生成する', () => {
    const condition = {
      ...getNewCondition(),
      keyMappings: [{ ...createKeyMapping(), sourceFieldCode: 'code', targetFieldCode: 'code' }],
      compareFields: [
        {
          ...createCompareField(),
          label: '請求額',
          sourceFieldCode: 'amount',
          targetFieldCode: 'amount',
        },
      ],
    };
    const makeRec = (id: string, code: string, amount: string) =>
      ({
        $id: { type: '__ID__', value: id },
        code: { type: 'SINGLE_LINE_TEXT', value: code },
        amount: { type: 'NUMBER', value: amount },
      }) as unknown as kintoneAPI.RecordData;

    const result = reconcileRecords({
      condition,
      sourceRecords: [makeRec('1', 'C-01', '10000')],
      targetRecords: [makeRec('2', 'C-01', '9000')],
    });

    const csv = buildReconciliationCsv({
      rows: result.rows,
      sourceLabel: '契約',
      targetLabel: '請求',
      sourceDisplayFieldCodes: [],
      targetDisplayFieldCodes: [],
    });

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(
      'ステータス,キー:code,契約件数,請求件数,請求額(契約),請求額(請求),請求額(差異)'
    );
    expect(csv).toContain('値不一致,C-01,1,1,10000,9000,1000');
  });
});
