import { describe, expect, test } from 'vitest';
import { BulkBridgeCommitError } from './bulk-bridge-commit';
import { describeTally, describeTargetError } from './bulk-bridge-report';

const counts = (updated: number, created: number, deleted: number) => ({
  updated,
  created,
  deleted,
});

/** kintone が返すエラー応答。失敗したバルクリクエストはロールバックされている */
const kintoneError = { results: [{}, { message: 'レコードが見つかりません', code: 'GAIA_RE01' }] };

describe('describeTally', () => {
  test('件数が0の内訳は省略する', () => {
    expect(
      describeTally('顧客マスタ', { processed: 3, updated: 2, created: 0, deleted: 0, skipped: 1 })
    ).toBe('顧客マスタ: 対象3件 / 更新2件 / スキップ1件');
  });
});

describe('describeTargetError', () => {
  test('一部だけ反映された場合は、反映済みと未反映の件数をエラー内容と合わせて示す', () => {
    const error = new BulkBridgeCommitError({
      applied: counts(2000, 0, 0),
      pending: counts(50, 1, 0),
      originalError: kintoneError,
    });

    const message = describeTargetError('顧客マスタ', error);

    expect(message).toContain('顧客マスタ');
    expect(message).toContain('一部のみ反映されました');
    expect(message).toContain('反映済み: 更新2000件');
    expect(message).toContain('未反映: 更新50件 / 新規作成1件');
    expect(message).toContain('レコードが見つかりません');
  });

  test('何も反映されなかった場合は、反映されなかったことと未反映の件数を示す', () => {
    const error = new BulkBridgeCommitError({
      applied: counts(0, 0, 0),
      pending: counts(0, 0, 3),
      originalError: kintoneError,
    });

    const message = describeTargetError('顧客マスタ', error);

    expect(message).toContain('反映されませんでした');
    expect(message).toContain('未反映: 削除3件');
    expect(message).not.toContain('反映済み');
  });

  test('応答が得られなかった場合は、反映されなかったと断定せず確認を促す', () => {
    const error = new BulkBridgeCommitError({
      applied: counts(0, 0, 0),
      pending: counts(0, 0, 3),
      originalError: new Error('network'),
    });

    const message = describeTargetError('顧客マスタ', error);

    expect(message).not.toContain('反映されませんでした');
    expect(message).toContain('結果不明: 削除3件');
    expect(message).toContain('連携先アプリのレコードを確認してください');
    expect(message).toContain('network');
  });

  test('途中まで反映した後に応答が得られなかった場合は、反映済みの件数と確認を促す文言を示す', () => {
    const error = new BulkBridgeCommitError({
      applied: counts(2000, 0, 0),
      pending: counts(50, 0, 0),
      originalError: new Error('timeout'),
    });

    const message = describeTargetError('顧客マスタ', error);

    expect(message).toContain('反映済み: 更新2000件');
    expect(message).toContain('結果不明: 更新50件');
    expect(message).toContain('連携先アプリのレコードを確認してください');
  });

  test('書き込み前のエラーは、アプリ名を付けてエラー内容を示す', () => {
    expect(describeTargetError('顧客マスタ', new Error('フィールドの取得に失敗'))).toBe(
      '顧客マスタ: エラーが発生しました: フィールドの取得に失敗'
    );
  });
});
