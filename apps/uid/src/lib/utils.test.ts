import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import { getNewCondition } from './plugin';
import { getId } from './utils';

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('uid getId', () => {
  const emptyRecord: kintoneAPI.RecordData = {};

  it('nanoid / uuid / random モードでそれぞれの形式の ID を生成する', () => {
    const base = getNewCondition();

    const nano = getId({ condition: { ...base, mode: 'nanoid' }, record: emptyRecord });
    expect(nano.length).toBe(21);

    const u = getId({ condition: { ...base, mode: 'uuid' }, record: emptyRecord });
    expect(u).toMatch(UUID_V4_PATTERN);

    const rnd = getId({ condition: { ...base, mode: 'random' }, record: emptyRecord });
    expect(rnd).toMatch(/^[0-9a-z]+$/);
  });

  it('custom モードで prefix・constant・field_value（欠損フィールド含む）・動的ルールを結合する', () => {
    const record: kintoneAPI.RecordData = {
      dept: { type: 'SINGLE_LINE_TEXT', value: 'SALES' },
      year: { type: 'NUMBER', value: '2026' },
    };
    const condition = {
      ...getNewCondition(),
      mode: 'custom' as const,
      customIDRules: [
        { id: 'r1', type: 'constant' as const, prefix: '', value: 'ID' },
        { id: 'r2', type: 'field_value' as const, prefix: '-', fieldCode: 'dept', format: '' },
        { id: 'r3', type: 'field_value' as const, prefix: '-', fieldCode: 'year', format: '' },
        { id: 'r4', type: 'field_value' as const, prefix: '', fieldCode: 'missing', format: '' },
        { id: 'r5', type: 'uuid' as const, prefix: '_' },
      ],
    };

    const generated = getId({ condition, record });
    expect(generated.startsWith('ID-SALES-2026_')).toBe(true);
    const uuidPart = generated.slice('ID-SALES-2026_'.length);
    expect(uuidPart).toMatch(UUID_V4_PATTERN);
  });

  it('未知の mode では例外を投げる', () => {
    const invalid = { ...getNewCondition(), mode: 'unknown' as never };
    expect(() => getId({ condition: invalid, record: emptyRecord })).toThrow('Unknown mode');
  });
});
