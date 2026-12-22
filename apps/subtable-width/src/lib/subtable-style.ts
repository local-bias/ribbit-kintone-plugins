export type SubtableColumnStyleRule = {
  fieldId: string;
  width: number;
};

const SAFE_FIELD_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const SUBTABLE_WIDTH_SCOPE_ATTR = 'data-ribbit-subtable-width';

/**
 * サブテーブル列のフィールドIDと幅指定から、一覧画面用のCSSルール文字列を生成する。
 * 幅が 0 以下の場合は該当列を非表示にする。
 * kintone標準スタイルに負けないよう body 属性セレクタでスコープ化する（詳細度 0,2,1）。
 */
export const buildSubtableWidthCss = (rules: readonly SubtableColumnStyleRule[]): string => {
  const scope = `body[${SUBTABLE_WIDTH_SCOPE_ATTR}]`;
  const blocks: string[] = [];

  for (const rule of rules) {
    const fieldId = String(rule.fieldId ?? '').trim();
    if (!fieldId || !SAFE_FIELD_ID_PATTERN.test(fieldId)) {
      continue;
    }

    const width = Number.isFinite(rule.width) ? Math.max(0, Math.round(rule.width)) : 0;
    if (width <= 0) {
      blocks.push(`${scope} .label-${fieldId}, ${scope} .value-${fieldId} { display: none; }`);
    } else {
      blocks.push(`${scope} .label-${fieldId} { width: ${width}px; }`);
    }
  }

  return blocks.join('\n');
};
