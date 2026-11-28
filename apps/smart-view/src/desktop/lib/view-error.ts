import { getKintoneErrorCode, getKintoneErrorMessage } from '@/lib/error';
import { t } from '@/lib/i18n';

/**
 * 一覧の表示を中断させたエラーの種類
 *
 * 原因が特定できるものは専用のフォールバックUIを表示するため、`unknown`と区別する
 */
export type ViewErrorKind =
  /** 一覧の絞り込み条件に、削除済みのユーザー・グループ・組織が残っている(GAIA_IL42) */
  | 'invalidFilterEntity'
  /** ドメイン全体のカーソル作成数上限に達した(GAIA_TM12) */
  | 'cursorCreationLimit'
  | 'unknown';

export type ViewError = {
  kind: ViewErrorKind;
  /** 利用者向けの概要メッセージ */
  message: string;
  /** kintone REST APIのエラーコード。取り出せない場合はnull */
  code: string | null;
  /** kintone REST APIが返した原文のメッセージ。取り出せない場合はnull */
  detail: string | null;
};

const VIEW_ERROR_KIND_BY_CODE: Record<string, ViewErrorKind> = {
  GAIA_IL42: 'invalidFilterEntity',
  GAIA_TM12: 'cursorCreationLimit',
};

const getMessage = (kind: ViewErrorKind, detail: string | null): string => {
  switch (kind) {
    case 'invalidFilterEntity':
      return t('desktop.error.invalidFilterEntity.description');
    case 'cursorCreationLimit':
      return t('desktop.error.domainCursorCreationLimitReachedError');
    case 'unknown':
      // 原因を特定できない場合でも、kintoneが返した原文が最も手がかりになるため優先して表示する
      return detail ?? t('desktop.error.unknownError');
  }
};

/**
 * レコード取得時に発生したエラーを、フォールバックUIが判断できる形へ変換する
 */
export const toViewError = (error: unknown): ViewError => {
  const code = getKintoneErrorCode(error);
  const detail = getKintoneErrorMessage(error) || null;
  const kind = (code ? VIEW_ERROR_KIND_BY_CODE[code] : undefined) ?? 'unknown';

  return { kind, message: getMessage(kind, detail), code, detail };
};
