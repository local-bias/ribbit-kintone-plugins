/**
 * kintone JavaScript API（APIラボ: `kintone.ai.generateText`）の Vision / AI-OCR 対応フラグ。
 *
 * 現時点の公式仕様では `options.messages[].content` が文字列型のみ対応しており、
 * 画像・PDF などのマルチモーダル入力には未対応のため `false` にしている。
 *
 * 将来 kintone AI JavaScript API が画像/ファイル入力に対応した際の有効化手順:
 * 1. `src/lib/ai/kintone-model.ts` の `formatKintoneUserMessage` を公式マルチモーダル仕様へ合わせる
 * 2. 必要なら下の `KINTONE_MODELS` に Vision 対応モデル ID を追加する
 * 3. 下の `KINTONE_AI_VISION_SUPPORTED` を `true` に変更する
 *
 * 設定画面の選択制御・保存バリデーション・接続確認・デスクトップ/モバイル実行はすべて
 * このフラグを参照するため、上記変更のみで kintone AI を即座に有効化できる。
 *
 * @see https://cybozu.dev/ja/kintone/docs/api-lab/js-ai/generate-text/
 */
export const KINTONE_AI_VISION_SUPPORTED = false;

/** APIラボのモデル一覧。モデル廃止時も保存済みの選択を別モデルに自動変更しない。 */
export const KINTONE_MODELS = [
  'claude-4-6-sonnet-v1',
  'claude-5-sonnet-v1',
  'claude-5-opus-v1',
  'claude-4-8-opus-v1',
  'claude-4-5-sonnet-v1',
  'claude-4-5-haiku-v1',
] as const;

export const DEFAULT_KINTONE_MODEL = KINTONE_MODELS[0];

export const isKintoneModel = (model: string): boolean => KINTONE_MODELS.some((id) => id === model);

export const KINTONE_MAX_TOKENS = 8192;

export class KintoneAiError extends Error {
  constructor(
    readonly kind:
      | 'timeout'
      | 'rate-limit'
      | 'context-length'
      | 'kintone-unavailable'
      | 'kintone-vision-unsupported'
      | 'kintone-failed'
      | 'kintone-output'
  ) {
    super(kind);
  }
}
