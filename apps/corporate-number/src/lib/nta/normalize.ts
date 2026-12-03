import type { LookupSourceKind } from './types';

/**
 * 全角英数字を半角に変換し、前後の空白・ハイフン類・スペースを除去する。
 */
export function normalizeIdentifierString(raw: string): string {
  const halfWidth = raw.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
  // ハイフン類（ASCIIハイフン、長音、ダッシュ、マイナス記号）と空白類を除去
  const cleaned = halfWidth.replace(/[\s\u3000\-‐‑‒–—―ー−]+/g, '');
  if (/^[tT]/.test(cleaned)) {
    return `T${cleaned.slice(1)}`;
  }
  return cleaned;
}

/**
 * 12桁の基礎番号から国税庁法人番号のチェックデジット（1〜9）を算出する。
 * アルゴリズム（総務省令）:
 * 下位12桁を右端から P1..P12 とし、奇数桁×1・偶数桁×2 の総和を 9 で割った余りを 9 から引く。
 */
export function calculateCorporateCheckDigit(base12Digits: string): number {
  if (!/^\d{12}$/.test(base12Digits)) {
    throw new Error('基礎番号は12桁の数字である必要があります');
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(base12Digits[11 - i]);
    const weight = (i + 1) % 2 === 1 ? 1 : 2;
    sum += digit * weight;
  }
  return 9 - (sum % 9);
}

/**
 * 13桁の法人番号のチェックデジットを検証する。
 */
export function isValidCorporateNumber(digits13: string): boolean {
  if (!/^\d{13}$/.test(digits13)) {
    return false;
  }
  const actualCheckDigit = Number(digits13[0]);
  if (actualCheckDigit === 0) {
    return false;
  }
  const expected = calculateCorporateCheckDigit(digits13.slice(1));
  return actualCheckDigit === expected;
}

/**
 * インボイス登録番号の形式（T + 13桁数字）を検証する。
 * 個人事業主の登録番号は法人番号チェックデジット規則に従わないため、桁数と先頭 T のみを検証する。
 */
export function isValidInvoiceNumberFormat(value: string): boolean {
  return /^T\d{13}$/.test(value);
}

export type ParsedIdentifierResult =
  | {
      ok: true;
      kind: LookupSourceKind;
      normalized: string;
      digits13: string;
      isCheckDigitValid: boolean;
    }
  | {
      ok: false;
      reason: 'empty' | 'invalid_format' | 'invalid_check_digit';
      normalized: string;
      expectedKind?: LookupSourceKind;
    };

/**
 * 入力値を解析・正規化し、法人番号またはインボイス番号として妥当か検証する。
 *
 * @param raw 入力値
 * @param options.expectedKind 入力フィールドの種類が固定されている場合は 'corporate' | 'invoice'、兼用フィールドの場合は 'auto'
 * @param options.normalize 全角・ハイフン等の自動正規化を行うか
 * @param options.validateCheckDigit 法人番号のチェックデジット検証を行うか
 */
export function parseIdentifier(
  raw: string,
  options: {
    expectedKind: LookupSourceKind | 'auto';
    normalize: boolean;
    validateCheckDigit: boolean;
  }
): ParsedIdentifierResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty', normalized: '' };
  }

  const normalized = options.normalize ? normalizeIdentifierString(trimmed) : trimmed;

  // インボイス番号判定
  const looksLikeInvoice =
    options.expectedKind === 'invoice' ||
    (options.expectedKind === 'auto' && /^T/i.test(normalized));

  if (looksLikeInvoice) {
    // インボイス専用フィールドに 13 桁数字のみ入力された場合は、正規化 ON なら先頭 T を補完
    const candidate =
      options.expectedKind === 'invoice' && options.normalize && /^\d{13}$/.test(normalized)
        ? `T${normalized}`
        : normalized;

    if (!isValidInvoiceNumberFormat(candidate)) {
      return {
        ok: false,
        reason: 'invalid_format',
        normalized: candidate,
        expectedKind: 'invoice',
      };
    }

    const digits13 = candidate.slice(1);
    return {
      ok: true,
      kind: 'invoice',
      normalized: candidate,
      digits13,
      isCheckDigitValid: isValidCorporateNumber(digits13),
    };
  }

  // 法人番号判定（法人番号専用フィールドに T 付きが入った場合、正規化 ON なら T を除去）
  const candidate =
    options.expectedKind === 'corporate' && options.normalize && /^T\d{13}$/.test(normalized)
      ? normalized.slice(1)
      : normalized;

  if (!/^\d{13}$/.test(candidate)) {
    return {
      ok: false,
      reason: 'invalid_format',
      normalized: candidate,
      expectedKind: 'corporate',
    };
  }

  const checkDigitValid = isValidCorporateNumber(candidate);
  if (options.validateCheckDigit && !checkDigitValid) {
    return {
      ok: false,
      reason: 'invalid_check_digit',
      normalized: candidate,
      expectedKind: 'corporate',
    };
  }

  return {
    ok: true,
    kind: 'corporate',
    normalized: candidate,
    digits13: candidate,
    isCheckDigitValid: checkDigitValid,
  };
}
