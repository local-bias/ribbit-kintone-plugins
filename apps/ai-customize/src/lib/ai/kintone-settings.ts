/** APIラボのモデル一覧。モデル廃止時も保存済みの選択を別モデルに自動変更しない。
 * https://cybozu.dev/ja/kintone/docs/api-lab/js-api/ai/generate-text/
 */
export const KINTONE_MODELS = [
  'claude-4-6-sonnet-v1',
  'claude-5-sonnet-v1',
  'claude-5-opus-v1',
  'claude-4-8-opus-v1',
  'claude-4-5-sonnet-v1',
  'claude-4-5-haiku-v1',
] as const;
export const isKintoneModel = (model: string) => KINTONE_MODELS.some((id) => id === model);
export const KINTONE_MAX_TOKENS = 8192;

export class KintoneAiError extends Error {
  constructor(
    readonly kind: 'timeout' | 'kintone-unavailable' | 'kintone-failed' | 'kintone-output'
  ) {
    super(kind);
  }
}
