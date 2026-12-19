import {
  extractKintoneErrorMessage,
  getKintoneErrorCode as getUtilsKintoneErrorCode,
} from '@repo/utils';
import { t } from './i18n';

/**
 * 受け取ったエラーから、kintone REST APIのエラーコード(GAIA_XXnn)を取り出す
 *
 * kintone REST APIは`Error`ではなく`{ code, id, message }`形式のプレーンオブジェクトで
 * rejectされるため、`instanceof Error`による判定では情報を取り出せない点に注意する
 */
export function getKintoneErrorCode(error: unknown): string | null {
  return getUtilsKintoneErrorCode(error) ?? null;
}

/**
 * 受け取ったエラーから、エラーメッセージを組み立てる
 *
 * メッセージを取り出せない場合は空文字を返す(`String(error)`による
 * `[object Object]`の表示を防ぐため)
 */
export function getKintoneErrorMessage(error: unknown): string {
  if (!error) {
    return '';
  }
  if (typeof error !== 'object') {
    return String(error);
  }
  if (!('message' in error) || typeof error.message !== 'string') {
    return '';
  }
  return extractKintoneErrorMessage(error, { fallback: '' });
}

/**
 * 複数のエラーから、利用者に提示するメッセージを組み立てる
 *
 * メッセージを取り出せないエラーは除外し、1件も残らない場合は不明なエラーとして扱う
 */
export function joinKintoneErrorMessages(errors: unknown[]): string {
  const messages = errors.map(getKintoneErrorMessage).filter((message) => !!message);
  return messages.length ? messages.join('\n') : t('common.error.unknownError');
}
