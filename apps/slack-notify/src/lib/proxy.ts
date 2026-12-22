import { isBotToken, isValidChannelId, SLACK_POST_MESSAGE_API } from './slack';

/**
 * 保存前の確認結果。
 * - register: 入力された API トークンをプロキシ設定に登録する
 * - keep: 既存の登録をそのまま使う
 */
export type TokenSavePlan =
  | { ok: true; action: 'register'; headers: Record<string, string> }
  | { ok: true; action: 'keep' }
  | { ok: false; reason: 'tokenRequired' }
  | { ok: false; reason: 'invalidToken' }
  | { ok: false; reason: 'invalidChannel'; labels: string[] };

/**
 * 保存時に API トークンをどう扱うかを決める純粋関数。
 */
export const planTokenSave = (params: {
  tokenInput: string;
  tokenRegistered: boolean;
  conditions: Array<{ channelId: string; memo: string }>;
}): TokenSavePlan => {
  const invalid = params.conditions
    .map((condition, index) => ({ condition, index }))
    .filter(
      ({ condition }) => condition.channelId.trim() !== '' && !isValidChannelId(condition.channelId)
    )
    .map(({ condition, index }) => condition.memo.trim() || `#${index + 1}`);
  if (invalid.length > 0) {
    return { ok: false, reason: 'invalidChannel', labels: invalid };
  }
  const token = params.tokenInput.trim();
  if (token !== '') {
    if (!isBotToken(token)) {
      return { ok: false, reason: 'invalidToken' };
    }
    return { ok: true, action: 'register', headers: { Authorization: `Bearer ${token}` } };
  }
  const usesSlack = params.conditions.some((condition) => isValidChannelId(condition.channelId));
  if (usesSlack && !params.tokenRegistered) {
    return { ok: false, reason: 'tokenRequired' };
  }
  return { ok: true, action: 'keep' };
};

/** プロキシ設定に Bot トークンが登録済みかどうか */
export const isTokenRegistered = (): boolean => {
  try {
    const existing = kintone.plugin.app.getProxyConfig(SLACK_POST_MESSAGE_API, 'POST') as {
      headers?: Record<string, string>;
    } | null;
    return Boolean(existing && Object.keys(existing.headers ?? {}).length > 0);
  } catch {
    return false;
  }
};

const PROXY_SAVE_TIMEOUT_MS = 30_000;

/** プロキシ設定に Bot トークンを登録する */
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
      kintone.plugin.app.setProxyConfig(SLACK_POST_MESSAGE_API, 'POST', headers, {}, () => {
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
