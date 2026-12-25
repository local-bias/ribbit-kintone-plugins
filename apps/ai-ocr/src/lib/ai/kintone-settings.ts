import {
  DEFAULT_KINTONE_MODEL,
  isKintoneModel,
  KINTONE_MAX_TOKENS,
  KINTONE_MODELS,
  type KintoneAiErrorKind,
} from '@repo/ai-proxy/kintone-ai';

/**
 * kintone JavaScript API（APIラボ: `kintone.ai.generateText`）の Vision / AI-OCR 対応フラグ。
 * 現時点の公式仕様では `options.messages[].content` が文字列型のみ対応のため `false`。
 */
export const KINTONE_AI_VISION_SUPPORTED = false;

export { DEFAULT_KINTONE_MODEL, isKintoneModel, KINTONE_MAX_TOKENS, KINTONE_MODELS };

export class KintoneAiError extends Error {
  constructor(readonly kind: KintoneAiErrorKind | 'kintone-vision-unsupported') {
    super(kind);
  }
}
