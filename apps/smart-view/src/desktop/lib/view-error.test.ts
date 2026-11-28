import { describe, expect, test } from 'vitest';
import { t } from '@/lib/i18n';
import { toViewError } from './view-error';

describe('toViewError', () => {
  test('削除済みユーザーが絞り込み条件に残っている場合、専用UI向けの種類として解釈する', () => {
    const error = {
      code: 'GAIA_IL42',
      id: 'RENzTybiIX9C9k8SPd2T',
      message:
        'レコードの絞り込み条件に指定したユーザー、グループ、または組織が存在しません。削除された可能性があります。',
    };

    const viewError = toViewError(error);

    expect(viewError.kind).toBe('invalidFilterEntity');
    expect(viewError.code).toBe('GAIA_IL42');
    expect(viewError.detail).toBe(error.message);
    expect(viewError.message).toBe(t('desktop.error.invalidFilterEntity.description'));
  });

  test('カーソル作成数の上限エラーは、従来通り専用のメッセージを表示する', () => {
    const viewError = toViewError({ code: 'GAIA_TM12', id: 'x', message: 'cursor limit' });

    expect(viewError.kind).toBe('cursorCreationLimit');
    expect(viewError.message).toBe(t('desktop.error.domainCursorCreationLimitReachedError'));
    expect(viewError.detail).toBe('cursor limit');
  });

  test('未知のkintoneエラーは、APIが返した原文のメッセージを表示する', () => {
    const viewError = toViewError({ code: 'GAIA_XXXX', id: 'x', message: '不正なリクエストです' });

    expect(viewError.kind).toBe('unknown');
    expect(viewError.code).toBe('GAIA_XXXX');
    expect(viewError.message).toBe('不正なリクエストです');
  });

  test('Errorインスタンスは、そのメッセージを表示する', () => {
    const viewError = toViewError(new Error('通信に失敗しました'));

    expect(viewError.kind).toBe('unknown');
    expect(viewError.code).toBeNull();
    expect(viewError.message).toBe('通信に失敗しました');
  });

  test('エラーコードを持つErrorインスタンスも、コードから種類を判定する', () => {
    // 将来ラッパーがKintoneRestAPIErrorのようなErrorサブクラスを投げるようになっても
    // 判定が壊れないことを保証する
    const error = Object.assign(new Error('レコードの絞り込み条件に...'), { code: 'GAIA_IL42' });

    const viewError = toViewError(error);

    expect(viewError.kind).toBe('invalidFilterEntity');
    expect(viewError.detail).toBe('レコードの絞り込み条件に...');
  });

  test('メッセージを持たない値でも、[object Object]を表示しない', () => {
    const viewError = toViewError({ foo: 'bar' });

    expect(viewError.kind).toBe('unknown');
    expect(viewError.detail).toBeNull();
    expect(viewError.message).toBe(t('desktop.error.unknownError'));
  });
});
