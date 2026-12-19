import { describe, expect, it } from 'vitest';
import { extractKintoneErrorMessage, getKintoneErrorCode } from './kintone-error';

describe('getKintoneErrorCode', () => {
  it('コード文字列を持つオブジェクトからエラーコードを抽出する', () => {
    expect(getKintoneErrorCode({ code: 'GAIA_RE01', message: 'not found' })).toBe('GAIA_RE01');
  });

  it('無効な値には undefined を返す', () => {
    expect(getKintoneErrorCode(null)).toBeUndefined();
    expect(getKintoneErrorCode(new Error('boom'))).toBeUndefined();
    expect(getKintoneErrorCode({ code: '' })).toBeUndefined();
    expect(getKintoneErrorCode({ code: 123 })).toBeUndefined();
  });
});

describe('extractKintoneErrorMessage', () => {
  it('Error インスタンス・文字列・null を適切に処理する', () => {
    expect(extractKintoneErrorMessage(new Error('失敗しました'))).toBe('失敗しました');
    expect(extractKintoneErrorMessage('文字列エラー')).toBe('文字列エラー');
    expect(extractKintoneErrorMessage(null, { fallback: '不明' })).toBe('不明');
    expect(extractKintoneErrorMessage({}, { fallback: '不明' })).toBe('不明');
  });

  it('message と errors を結合して返す', () => {
    const error = {
      code: 'CB_VA01',
      message: '入力内容が正しくありません。',
      errors: {
        'record.title.value': { messages: ['必須です。'] },
      },
    };
    expect(extractKintoneErrorMessage(error)).toBe(
      '入力内容が正しくありません。 (title: 必須です。)'
    );
    expect(extractKintoneErrorMessage(error, { preferFieldErrors: true })).toBe(
      'title: 必須です。'
    );
  });

  it('codeFormat に応じてエラーコードを付与する', () => {
    const error = { code: 'GAIA_CO02', message: '競合しました' };
    expect(extractKintoneErrorMessage(error, { codeFormat: 'prefix' })).toBe(
      'GAIA_CO02: 競合しました'
    );
    expect(extractKintoneErrorMessage(error, { codeFormat: 'bracket-prefix' })).toBe(
      '[GAIA_CO02] 競合しました'
    );
    expect(extractKintoneErrorMessage(error, { codeFormat: 'suffix-parens' })).toBe(
      '競合しました (GAIA_CO02)'
    );
  });

  it('results 配列（bulkRequest）やネスト error を解決する', () => {
    expect(extractKintoneErrorMessage({ results: [{}, { message: '2件目で失敗' }] })).toBe(
      '2件目で失敗'
    );
    expect(extractKintoneErrorMessage({ error: { message: 'ネストエラー' } })).toBe('ネストエラー');
    expect(extractKintoneErrorMessage({ code: 'CB_NO02' })).toBe('CB_NO02');
  });

  it('code / errors を持つ Error サブクラスや循環参照を安全に処理する', () => {
    const codedError = Object.assign(new Error('権限がありません'), {
      code: 'CB_NO02',
      errors: { 'record.title.value': { messages: ['閲覧不可'] } },
    });
    expect(extractKintoneErrorMessage(codedError, { codeFormat: 'prefix' })).toBe(
      'CB_NO02: 権限がありません (title: 閲覧不可)'
    );
    expect(extractKintoneErrorMessage(codedError, { preferFieldErrors: true })).toBe(
      'title: 閲覧不可'
    );

    const cyclic: Record<string, unknown> = { reason: '循環フォールバック' };
    cyclic.error = cyclic;
    expect(extractKintoneErrorMessage(cyclic, { fallback: '不明' })).toBe('循環フォールバック');
  });
});
