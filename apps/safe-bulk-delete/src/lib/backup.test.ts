import { describe, expect, it } from 'vitest';
import {
  type BackupFieldMeta,
  buildBackupCsv,
  buildBackupFileName,
  getBackupOmissions,
  resolveBackupColumns,
  stringifyFieldValue,
} from './backup';

const fields: BackupFieldMeta[] = [
  { code: 'title', label: '件名', type: 'SINGLE_LINE_TEXT' },
  { code: 'tags', label: '分類', type: 'CHECK_BOX' },
  { code: 'owner', label: '担当者', type: 'USER_SELECT' },
  { code: 'files', label: '添付', type: 'FILE' },
  { code: 'items', label: '明細', type: 'SUBTABLE' },
  { code: 'memo', label: '件名', type: 'MULTI_LINE_TEXT' },
];

const records = [
  {
    $id: { type: '__ID__', value: '7' },
    $revision: { type: '__REVISION__', value: '3' },
    title: { type: 'SINGLE_LINE_TEXT', value: 'A, "引用" あり' },
    tags: { type: 'CHECK_BOX', value: ['重要', '至急'] },
    owner: { type: 'USER_SELECT', value: [{ code: 'sato', name: '佐藤' }] },
    files: {
      type: 'FILE',
      value: [{ name: '見積.pdf', fileKey: 'k', contentType: 'application/pdf', size: '1' }],
    },
    items: { type: 'SUBTABLE', value: [{ id: '1', value: {} }] },
    memo: { type: 'MULTI_LINE_TEXT', value: '1行目\n2行目' },
    レコード番号: { type: 'RECORD_NUMBER', value: '7' },
    作成者: { type: 'CREATOR', value: { code: 'suzuki', name: '鈴木' } },
  },
];

describe('stringifyFieldValue', () => {
  it('種類ごとに文字列にする', () => {
    expect(stringifyFieldValue({ type: 'CHECK_BOX', value: ['a', 'b'] })).toBe('a\nb');
    expect(stringifyFieldValue({ type: 'USER_SELECT', value: [{ code: 'u1', name: 'U' }] })).toBe(
      'u1'
    );
    expect(stringifyFieldValue({ type: 'FILE', value: [{ name: 'x.pdf', fileKey: 'k' }] })).toBe(
      'x.pdf'
    );
    expect(stringifyFieldValue({ type: 'CREATOR', value: { code: 'c', name: 'C' } })).toBe('c');
    expect(stringifyFieldValue({ type: 'NUMBER', value: null })).toBe('');
    expect(stringifyFieldValue(undefined)).toBe('');
  });
});

describe('resolveBackupColumns', () => {
  it('レコードIDを先頭に、サブテーブルとリビジョンを除き、定義外の列も足す', () => {
    const columns = resolveBackupColumns(fields, records).map((c) => c.code);
    expect(columns).toEqual([
      '$id',
      'title',
      'tags',
      'owner',
      'files',
      'memo',
      'レコード番号',
      '作成者',
    ]);
  });
});

describe('buildBackupCsv', () => {
  it('BOM 付き・CRLF・エスケープ済みの CSV を作る', () => {
    const csv = buildBackupCsv(fields, records);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const body = csv.slice(1);
    const [header] = body.split('\r\n');
    expect(header).toBe('レコードID,件名(title),分類,担当者,添付,件名(memo),レコード番号,作成者');
    expect(body).toContain('"A, ""引用"" あり"');
    expect(body).toContain('"重要\n至急"');
    expect(body).toContain('"1行目\n2行目"');
    expect(body.endsWith('\r\n')).toBe(true);
  });

  it('対象 0 件なら見出しだけ', () => {
    const csv = buildBackupCsv(fields, []);
    expect(csv.slice(1).split('\r\n').filter(Boolean)).toHaveLength(1);
  });
});

describe('getBackupOmissions', () => {
  it('サブテーブルと添付の有無を返す', () => {
    expect(getBackupOmissions(fields)).toEqual({ hasSubtable: true, hasFile: true });
    expect(getBackupOmissions([fields[0] as BackupFieldMeta])).toEqual({
      hasSubtable: false,
      hasFile: false,
    });
  });
});

describe('buildBackupFileName', () => {
  it('アプリID・日時・件数を含む', () => {
    expect(buildBackupFileName(12, 35, new Date(2026, 11, 21, 9, 5))).toBe(
      '削除前バックアップ_app12_20261221-0905_35件.csv'
    );
  });
});
