import { describe, expect, test } from 'vitest';
import { getKintoneErrorCode, getKintoneErrorMessage, joinKintoneErrorMessages } from './error';
import { t } from './i18n';

describe('getKintoneErrorCode', () => {
  test('kintone REST APIのエラーオブジェクトからエラーコードを取り出す', () => {
    expect(getKintoneErrorCode({ code: 'GAIA_IL42', id: 'x', message: 'y' })).toBe('GAIA_IL42');
  });

  test('エラーコードを持たない値からはnullを返す', () => {
    expect(getKintoneErrorCode(new Error('error'))).toBeNull();
    expect(getKintoneErrorCode({ code: 42 })).toBeNull();
    expect(getKintoneErrorCode('error')).toBeNull();
    expect(getKintoneErrorCode(null)).toBeNull();
  });
});

describe('getKintoneErrorMessage', () => {
  test('メッセージを持たないオブジェクトは[object Object]ではなく空文字を返す', () => {
    expect(getKintoneErrorMessage({ code: 'GAIA_IL42' })).toBe('');
  });

  test('フィールドごとのエラーがある場合、メッセージに添えて返す', () => {
    const message = getKintoneErrorMessage({
      message: '入力内容が正しくありません。',
      errors: { 'record.文字列__1行_.value': { messages: ['必須です。'] } },
    });
    expect(message).toBe('入力内容が正しくありません。 (文字列__1行_: 必須です。)');
  });
});

describe('joinKintoneErrorMessages', () => {
  test('メッセージを取り出せるエラーのみを改行で連結する', () => {
    expect(joinKintoneErrorMessages([{ message: '1件目' }, { code: 'GAIA_IL42' }, new Error('2件目')])).toBe(
      '1件目\n2件目'
    );
  });

  test('メッセージが1件も取り出せない場合は不明なエラーとして扱う', () => {
    expect(joinKintoneErrorMessages([{ code: 'GAIA_IL42' }])).toBe(t('common.error.unknownError'));
  });
});
