import { planProxyTokenSave } from '@repo/record-notify';
import { isProxyTokenRegistered, registerProxyToken } from '@repo/record-notify/kintone';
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
  const plan = planProxyTokenSave({
    tokenInput: params.tokenInput,
    tokenRegistered: params.tokenRegistered,
    conditions: params.conditions,
    getTarget: (condition) => condition.roomId,
    isValidTarget: isValidRoomId,
    buildHeaders: (token) => ({ [CHATWORK_TOKEN_HEADER]: token }),
  });
  if (!plan.ok && plan.reason === 'invalidTarget') {
    return { ok: false, reason: 'invalidRoom', labels: plan.labels };
  }
  if (!plan.ok && plan.reason === 'invalidToken') {
    throw new Error('Unexpected invalidToken plan result for Chatwork');
  }
  return plan;
};

/** プロキシ設定に API トークンが登録済みかどうか */
export const isTokenRegistered = (): boolean => isProxyTokenRegistered(CHATWORK_ROOMS_API);

/** プロキシ設定に API トークンを登録する */
export const registerToken = (headers: Record<string, string>): Promise<void> =>
  registerProxyToken(CHATWORK_ROOMS_API, headers);
