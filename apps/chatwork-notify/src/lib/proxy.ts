import { CHATWORK_ROOMS_API, CHATWORK_TOKEN_HEADER, isValidRoomId } from './chatwork';

/**
 * 保存前の確認結果。
 * - register: 入力された API トークンをプロキシ設定に登録する
 * - keep: 既存の登録をそのまま使う
 */
export type TokenSavePlan =
  | { ok: true; action: 'register'; headers: Record<string, string> }
  | { ok: true; action: 'keep' }
  | { ok: false; reason: 'tokenRequired' }
  | { ok: false; reason: 'invalidRoom'; labels: string[] };

/**
 * 保存時に API トークンをどう扱うかを決める純粋関数。
 */
export const planTokenSave = (params: {
  tokenInput: string;
  tokenRegistered: boolean;
  conditions: Array<{ roomId: string; memo: string }>;
}): TokenSavePlan => {
  const invalid = params.conditions
    .map((condition, index) => ({ condition, index }))
    .filter(({ condition }) => condition.roomId.trim() !== '' && !isValidRoomId(condition.roomId))
    .map(({ condition, index }) => condition.memo.trim() || `#${index + 1}`);
  if (invalid.length > 0) {
    return { ok: false, reason: 'invalidRoom', labels: invalid };
  }
  const token = params.tokenInput.trim();
  if (token !== '') {
    return { ok: true, action: 'register', headers: { [CHATWORK_TOKEN_HEADER]: token } };
  }
  const usesChatwork = params.conditions.some((condition) => isValidRoomId(condition.roomId));
  if (usesChatwork && !params.tokenRegistered) {
    return { ok: false, reason: 'tokenRequired' };
  }
  return { ok: true, action: 'keep' };
};

/** プロキシ設定に API トークンが登録済みかどうか */
export const isTokenRegistered = (): boolean => {
  try {
    const existing = kintone.plugin.app.getProxyConfig(CHATWORK_ROOMS_API, 'POST') as {
      headers?: Record<string, string>;
    } | null;
    return Boolean(existing && Object.keys(existing.headers ?? {}).length > 0);
  } catch {
    return false;
  }
};

const PROXY_SAVE_TIMEOUT_MS = 30_000;

/** プロキシ設定に API トークンを登録する */
export const registerToken = (headers: Record<string, string>): Promise<void> =>
  new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('timeout'));
      }
    }, PROXY_SAVE_TIMEOUT_MS);
    try {
      kintone.plugin.app.setProxyConfig(CHATWORK_ROOMS_API, 'POST', headers, {}, () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      });
    } catch (error) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    }
  });
