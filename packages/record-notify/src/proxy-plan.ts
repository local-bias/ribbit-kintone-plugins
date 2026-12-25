/**
 * 保存前のトークン確認結果。
 * - register: 入力されたトークンをプロキシ設定に登録する
 * - keep: 既存の登録をそのまま使う
 */
export type ProxyTokenSavePlan =
  | { ok: true; action: 'register'; headers: Record<string, string> }
  | { ok: true; action: 'keep' }
  | { ok: false; reason: 'tokenRequired' }
  | { ok: false; reason: 'invalidToken' }
  | { ok: false; reason: 'invalidTarget'; labels: string[] };

/**
 * 保存時に API トークンをどう扱うかを決める純粋関数。
 */
export const planProxyTokenSave = <TCondition extends { memo: string }>(params: {
  tokenInput: string;
  tokenRegistered: boolean;
  conditions: TCondition[];
  getTarget: (condition: TCondition) => string;
  isValidTarget: (target: string) => boolean;
  isValidToken?: (token: string) => boolean;
  buildHeaders: (token: string) => Record<string, string>;
}): ProxyTokenSavePlan => {
  const invalid = params.conditions
    .map((condition, index) => ({ condition, index }))
    .filter(({ condition }) => {
      const target = params.getTarget(condition);
      return target.trim() !== '' && !params.isValidTarget(target);
    })
    .map(({ condition, index }) => condition.memo.trim() || `#${index + 1}`);
  if (invalid.length > 0) {
    return { ok: false, reason: 'invalidTarget', labels: invalid };
  }
  const token = params.tokenInput.trim();
  if (token !== '') {
    if (params.isValidToken && !params.isValidToken(token)) {
      return { ok: false, reason: 'invalidToken' };
    }
    return { ok: true, action: 'register', headers: params.buildHeaders(token) };
  }
  const usesTarget = params.conditions.some((condition) =>
    params.isValidTarget(params.getTarget(condition))
  );
  if (usesTarget && !params.tokenRegistered) {
    return { ok: false, reason: 'tokenRequired' };
  }
  return { ok: true, action: 'keep' };
};
