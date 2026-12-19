import { extractKintoneErrorMessage, getKintoneErrorCode } from '@repo/utils';

/**
 * 不明な型のエラーオブジェクトからメッセージを抽出する
 * @param error - 任意のエラーオブジェクト
 * @param fallbackMessage - メッセージを抽出できない場合のデフォルトメッセージ
 * @returns エラーメッセージ文字列
 */
export const extractErrorMessage = (
  error: unknown,
  fallbackMessage = '不明なエラーが発生しました'
): string => {
  const extracted = extractKintoneErrorMessage(error, {
    fallback: '',
    preferFieldErrors: true,
  });
  if (extracted) {
    return extracted;
  }

  if (typeof error === 'object' && error !== null) {
    try {
      const json = JSON.stringify(error);
      if (json !== '{}') {
        return json;
      }
    } catch {
      // JSON 変換に失敗した場合は無視
    }
  }

  return fallbackMessage;
};

/** kintone REST APIの「レコードが見つからない」エラーのコード(削除済み・閲覧権限なし) */
const RECORD_NOT_FOUND_ERROR_CODE = 'GAIA_RE01';

/** kintone REST APIの「レコードが見つからない」エラーかどうか */
export const isRecordNotFoundError = (error: unknown): boolean =>
  getKintoneErrorCode(error) === RECORD_NOT_FOUND_ERROR_CODE;
