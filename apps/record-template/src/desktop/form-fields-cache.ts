import { getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { GUEST_SPACE_ID } from '@/lib/global';

const cache = new Map<string, Promise<Record<string, kintoneAPI.FieldProperty>>>();

/**
 * 対象アプリのフォームフィールド定義を取得してメモリキャッシュする。
 * 失敗時はキャッシュを残さず空オブジェクトを返す。
 */
export const getCachedFormFields = (
  appId: string
): Promise<Record<string, kintoneAPI.FieldProperty>> => {
  const trimmed = appId.trim();
  if (!trimmed) {
    return Promise.resolve({});
  }
  let promise = cache.get(trimmed);
  if (!promise) {
    promise = getFormFields({
      app: trimmed,
      guestSpaceId: GUEST_SPACE_ID,
    })
      .then((res) => res.properties)
      .catch(() => {
        cache.delete(trimmed);
        return {};
      });
    cache.set(trimmed, promise);
  }
  return promise;
};
