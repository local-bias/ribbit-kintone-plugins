import { planProxyTokenSave } from '@repo/record-notify';
import { isProxyTokenRegistered, registerProxyToken } from '@repo/record-notify/kintone';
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
  const plan = planProxyTokenSave({
    tokenInput: params.tokenInput,
    tokenRegistered: params.tokenRegistered,
    conditions: params.conditions,
    getTarget: (condition) => condition.channelId,
    isValidTarget: isValidChannelId,
    isValidToken: isBotToken,
    buildHeaders: (token) => ({ Authorization: `Bearer ${token}` }),
  });
  if (!plan.ok && plan.reason === 'invalidTarget') {
    return { ok: false, reason: 'invalidChannel', labels: plan.labels };
  }
  return plan;
};

/** プロキシ設定に Bot トークンが登録済みかどうか */
export const isTokenRegistered = (): boolean => isProxyTokenRegistered(SLACK_POST_MESSAGE_API);

/** プロキシ設定に Bot トークンを登録する */
export const registerToken = (headers: Record<string, string>): Promise<void> =>
  registerProxyToken(SLACK_POST_MESSAGE_API, headers);
