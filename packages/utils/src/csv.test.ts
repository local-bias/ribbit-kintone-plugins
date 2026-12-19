import { describe, expect, it } from 'vitest';
import { buildCsv, escapeCsvCell } from './csv';

describe('escapeCsvCell', () => {
  it('RFC 4180 に従いカンマ・ダブルクォート・改行をエスケープする', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('a"b')).toBe('"a""b"');
    expect(escapeCsvCell('a\nb')).toBe('"a\nb"');
  });

  it('数式インジェクション文字で始まる非数値を無害化する', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|"/C calc"!A0')).toBe(`"'+cmd|""/C calc""!A0"`);
    expect(escapeCsvCell('-1+1')).toBe("'-1+1");
    expect(escapeCsvCell('@SUM(1,1)')).toBe('"\'@SUM(1,1)"');
    expect(escapeCsvCell('\tfoo')).toBe("'\tfoo");
    expect(escapeCsvCell('\rfoo')).toBe('"\'\rfoo"');
  });

  it('純粋な数値・符号付き数値はそのまま出力する', () => {
    expect(escapeCsvCell('-123.45')).toBe('-123.45');
    expect(escapeCsvCell('+42')).toBe('+42');
    expect(escapeCsvCell(0)).toBe('0');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });
});

describe('buildCsv', () => {
  it('BOM 付き CRLF CSV を生成できる', () => {
    expect(
      buildCsv(
        [
          ['名前', '備考'],
          ['山田', '=1+1'],
        ],
        { bom: true }
      )
    ).toBe("\uFEFF名前,備考\r\n山田,'=1+1");
  });
});
