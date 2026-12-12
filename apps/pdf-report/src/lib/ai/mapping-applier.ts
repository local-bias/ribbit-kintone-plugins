import type {
  FieldBinding,
  ReportTemplateDocument,
  SubtablePagination,
} from '@/schema/report-template';
import {
  type AiMappingResponse,
  AiMappingResponseSchema,
  type AiMappingSuggestionItem,
} from './mapping-types';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const normalizeFiniteNumber = (value: unknown, transform: (n: number) => number): unknown =>
  typeof value === 'number' && Number.isFinite(value) ? transform(value) : value;

/**
 * 文字列リテラル・コメントを考慮して、テキスト内のトップレベル `{ ... }` 候補をすべて抽出する。
 * 前後の説明文に `{{page}}` のような波括弧が含まれていても、本体の JSON ブロック境界を正確に切り出す。
 */
const extractBalancedJsonObjects = (
  text: string
): { candidates: string[]; hasUnclosedBrace: boolean } => {
  const candidates: string[] = [];
  let inString = false;
  let escaped = false;
  let depth = 0;
  let startIndex = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    // JSON ブロック外（前置き・後置きの自然文）では `"` や `//`・`/*` を JSON 構文として解釈しない
    if (depth === 0) {
      if (ch === '{') {
        startIndex = i;
        depth = 1;
      }
      continue;
    }

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    // 文字列外のコメントは深さカウントから除外
    if (ch === '/' && next === '/') {
      const nl = text.indexOf('\n', i + 2);
      if (nl === -1) break;
      i = nl;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      if (end === -1) break;
      i = end + 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0 && startIndex !== -1) {
        candidates.push(text.slice(startIndex, i + 1));
        startIndex = -1;
      }
    }
  }

  return {
    candidates,
    hasUnclosedBrace: depth > 0 && startIndex !== -1,
  };
};

/**
 * 厳密な JSON.parse に失敗した際の安全な修復処理。
 * 文字列リテラルの中身を保持したまま、LLM 応答で起きやすい以下のみを正規化する:
 * - 文字列外の単一行コメント (`// ...`) / 複数行コメント (`/* ... *\/`) の除去
 * - 配列・オブジェクト末尾の余分なカンマ (trailing comma) の除去
 * - 文字列内の未エスケープ生改行・生タブのエスケープ
 */
const repairJsonText = (input: string): string => {
  const out: string[] = [];
  let inString = false;
  let escaped = false;

  const peekNextSignificantChar = (fromIndex: number): string | null => {
    let j = fromIndex;
    while (j < input.length) {
      const c = input[j];
      const n = input[j + 1];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
        j += 1;
        continue;
      }
      if (c === '/' && n === '/') {
        const nl = input.indexOf('\n', j + 2);
        if (nl === -1) return null;
        j = nl + 1;
        continue;
      }
      if (c === '/' && n === '*') {
        const end = input.indexOf('*/', j + 2);
        if (end === -1) return null;
        j = end + 2;
        continue;
      }
      return c ?? null;
    }
    return null;
  };

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inString) {
      if (escaped) {
        out.push(ch ?? '');
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out.push(ch);
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out.push(ch);
        inString = false;
        continue;
      }
      if (ch === '\r') {
        if (next === '\n') i += 1;
        out.push('\\n');
        continue;
      }
      if (ch === '\n') {
        out.push('\\n');
        continue;
      }
      if (ch === '\t') {
        out.push('\\t');
        continue;
      }
      out.push(ch ?? '');
      continue;
    }

    if (ch === '"') {
      inString = true;
      out.push(ch);
      continue;
    }
    if (ch === '/' && next === '/') {
      const nl = input.indexOf('\n', i + 2);
      if (nl === -1) break;
      i = nl - 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = input.indexOf('*/', i + 2);
      if (end === -1) break;
      i = end + 1;
      continue;
    }
    if (ch === ',') {
      const nextSig = peekNextSignificantChar(i + 1);
      if (nextSig === ']' || nextSig === '}') {
        continue;
      }
    }
    out.push(ch ?? '');
  }

  return out.join('');
};

const tryParseJsonWithRepair = (
  candidate: string
): { ok: true; value: unknown } | { ok: false; error: unknown } => {
  try {
    return { ok: true, value: JSON.parse(candidate) };
  } catch (firstError) {
    const repaired = repairJsonText(candidate);
    if (repaired !== candidate) {
      try {
        return { ok: true, value: JSON.parse(repaired) };
      } catch {
        // 元のエラーを優先して報告する
      }
    }
    return { ok: false, error: firstError };
  }
};

/**
 * パース済みのAI応答オブジェクト（Structured Output または JSON テキスト解析結果）を
 * 安全に事前正規化したうえで AiMappingResponseSchema で検証する。
 */
export const normalizeAiMappingResponse = (raw: unknown): AiMappingResponse => {
  if (!isRecord(raw) || (!('suggestions' in raw) && !('summary' in raw))) {
    throw new Error(
      'AIの提案フォーマットが不正です: 必須のルート項目（suggestions / summary）が見つかりません'
    );
  }

  const normalizedSuggestions = Array.isArray(raw.suggestions)
    ? raw.suggestions.map((entry, index) => {
        if (!isRecord(entry)) return entry;
        const rawBinding = isRecord(entry.binding) ? entry.binding : undefined;
        const resolvedSchemaName =
          typeof entry.schemaName === 'string' && entry.schemaName.trim() !== ''
            ? entry.schemaName.trim()
            : typeof rawBinding?.schemaName === 'string' && rawBinding.schemaName.trim() !== ''
              ? rawBinding.schemaName.trim()
              : '';
        const resolvedId =
          typeof entry.id === 'string' && entry.id.trim() !== ''
            ? entry.id.trim()
            : `sug_${index + 1}`;

        const rawFormat = rawBinding && isRecord(rawBinding.format) ? rawBinding.format : undefined;
        const normalizedFormat = rawFormat
          ? {
              ...rawFormat,
              decimalPlaces:
                rawFormat.decimalPlaces === null
                  ? null
                  : normalizeFiniteNumber(rawFormat.decimalPlaces, (n) =>
                      clamp(Math.round(n), 0, 6)
                    ),
              attachmentIndex: normalizeFiniteNumber(rawFormat.attachmentIndex, (n) =>
                Math.max(0, Math.round(n))
              ),
            }
          : rawBinding?.format;

        const normalizedBinding = rawBinding
          ? {
              ...rawBinding,
              schemaName:
                resolvedSchemaName !== ''
                  ? resolvedSchemaName
                  : typeof rawBinding.schemaName === 'string'
                    ? ''
                    : rawBinding.schemaName,
              format: normalizedFormat,
            }
          : entry.binding;

        return {
          ...entry,
          id: resolvedId,
          schemaName:
            resolvedSchemaName !== ''
              ? resolvedSchemaName
              : typeof entry.schemaName === 'string'
                ? ''
                : entry.schemaName,
          pageIndex: normalizeFiniteNumber(entry.pageIndex, (n) => Math.max(0, Math.round(n))),
          width: normalizeFiniteNumber(entry.width, (n) => Math.max(1, n)),
          height: normalizeFiniteNumber(entry.height, (n) => Math.max(1, n)),
          fontSize: normalizeFiniteNumber(entry.fontSize, (n) => clamp(n, 4, 72)),
          binding: normalizedBinding,
        };
      })
    : raw.suggestions;

  const rawPagination = raw.subtablePaginationSuggestion;
  let normalizedPagination: unknown = rawPagination;
  if (isRecord(rawPagination)) {
    if (rawPagination.enabled === false) {
      // 無効時は数値項目が 0 等で返ることがあるため null に正規化する
      normalizedPagination = null;
    } else {
      normalizedPagination = {
        ...rawPagination,
        rowsPerFirstPage: normalizeFiniteNumber(rawPagination.rowsPerFirstPage, (n) =>
          clamp(Math.round(n), 1, 100)
        ),
        rowsPerContinuationPage: normalizeFiniteNumber(rawPagination.rowsPerContinuationPage, (n) =>
          clamp(Math.round(n), 1, 100)
        ),
        rowHeightMm: normalizeFiniteNumber(rawPagination.rowHeightMm, (n) => clamp(n, 1, 100)),
        continuationStartYOffsetMm: normalizeFiniteNumber(
          rawPagination.continuationStartYOffsetMm,
          (n) => clamp(n, -250, 250)
        ),
      };
    }
  }

  const prepared = {
    ...raw,
    suggestions: normalizedSuggestions,
    subtablePaginationSuggestion: normalizedPagination,
  };

  const validated = AiMappingResponseSchema.safeParse(prepared);
  if (!validated.success) {
    throw new Error(
      `AIの提案フォーマットが不正です: ${validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`
    );
  }

  // binding.schemaName を親要素の schemaName と一致させる正規化
  return {
    summary: validated.data.summary,
    suggestions: validated.data.suggestions.map((item) => ({
      ...item,
      binding: {
        ...item.binding,
        schemaName: item.schemaName,
      },
    })),
    subtablePaginationSuggestion: validated.data.subtablePaginationSuggestion ?? null,
  };
};

/**
 * AIのテキスト応答からJSONオブジェクトを抽出し、AiMappingResponseSchema で検証・正規化する。
 */
export const parseAiMappingJsonText = (rawText: string): AiMappingResponse => {
  const trimmed = rawText.trim();
  if (trimmed === '') {
    throw new Error('AIの応答が空でした');
  }

  const candidateSet = new Set<string>();
  const addCandidate = (value: string) => {
    const t = value.trim();
    if (t !== '') candidateSet.add(t);
  };

  let sawUnclosedBrace = false;

  // 1. コードフェンス内の候補を優先収集
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  for (const match of trimmed.matchAll(fenceRegex)) {
    const block = (match[1] ?? '').trim();
    if (block === '') continue;
    addCandidate(block);
    const extracted = extractBalancedJsonObjects(block);
    sawUnclosedBrace ||= extracted.hasUnclosedBrace;
    for (const obj of extracted.candidates) {
      addCandidate(obj);
    }
  }

  // 2. テキスト全体からバランス括弧でトップレベル `{ ... }` を抽出（長い候補を優先）
  const wholeExtracted = extractBalancedJsonObjects(trimmed);
  sawUnclosedBrace ||= wholeExtracted.hasUnclosedBrace;
  const sortedWhole = [...wholeExtracted.candidates].sort((a, b) => b.length - a.length);
  for (const obj of sortedWhole) {
    addCandidate(obj);
  }

  // 3. 候補が1件も見つからない場合のフォールバック判定
  if (candidateSet.size === 0) {
    if (sawUnclosedBrace) {
      throw new Error(
        'AIの応答JSONが途中で途切れているか、正しく閉じられていません。対象フィールドや補足指示を絞って再試行してください。'
      );
    }
    throw new Error('AIの応答からJSONオブジェクトを検出できませんでした');
  }

  let firstParseError: unknown = null;
  let firstValidationError: Error | null = null;
  let sawCandidateWithRootKeys = false;

  for (const candidate of candidateSet) {
    const parsed = tryParseJsonWithRepair(candidate);
    if (!parsed.ok) {
      if (firstParseError === null) {
        firstParseError = parsed.error;
      }
      continue;
    }

    if (isRecord(parsed.value) && ('suggestions' in parsed.value || 'summary' in parsed.value)) {
      sawCandidateWithRootKeys = true;
    }

    try {
      return normalizeAiMappingResponse(parsed.value);
    } catch (error) {
      if (firstValidationError === null) {
        firstValidationError = error instanceof Error ? error : new Error(String(error));
      }
    }
  }

  // 前置きテキストの `{}` や `{{page}}` が先に拾われていても、本体 JSON が途中で途切れていればそちらを優先報告する
  if (sawUnclosedBrace && !sawCandidateWithRootKeys) {
    throw new Error(
      'AIの応答JSONが途中で途切れているか、正しく閉じられていません。対象フィールドや補足指示を絞って再試行してください。'
    );
  }

  if (firstValidationError !== null) {
    throw firstValidationError;
  }

  throw new Error(
    `AIの応答JSONの構文解析に失敗しました: ${firstParseError instanceof Error ? firstParseError.message : String(firstParseError)}`
  );
};

/**
 * ユーザーが承認したAIマッピング提案を ReportTemplateDocument に安全にマージする純粋関数。
 */
export const applyMappingSuggestionsToDocument = (params: {
  document: ReportTemplateDocument;
  suggestions: readonly AiMappingSuggestionItem[];
  selectedIds: ReadonlySet<string>;
  applySubtablePagination: boolean;
  subtablePaginationSuggestion?: SubtablePagination | null;
  pageDimensions?: ReadonlyArray<{ widthMm: number; heightMm: number }>;
  primaryFontName: string;
}): ReportTemplateDocument => {
  const {
    document: doc,
    suggestions,
    selectedIds,
    applySubtablePagination,
    subtablePaginationSuggestion,
    pageDimensions,
    primaryFontName,
  } = params;

  const chosen = suggestions.filter((item) => selectedIds.has(item.id));
  if (chosen.length === 0 && !(applySubtablePagination && subtablePaginationSuggestion)) {
    return doc;
  }

  // ページ配列をディープコピー
  const nextSchemas = (doc.schemas.length > 0 ? doc.schemas : [[]]).map((page) =>
    page.map((item) => ({ ...item }))
  );
  const bindingMap = new Map<string, FieldBinding>(
    doc.bindings.map((binding) => [binding.schemaName, { ...binding }])
  );

  for (const item of chosen) {
    const targetPageIndex = Math.max(0, item.pageIndex);
    while (nextSchemas.length <= targetPageIndex) {
      nextSchemas.push([]);
    }

    const pageBounds = pageDimensions?.[targetPageIndex] ?? {
      widthMm: doc.blankPage.width,
      heightMm: doc.blankPage.height,
    };

    const clampedWidth = clamp(item.width, 4, pageBounds.widthMm);
    const clampedHeight = clamp(item.height, 3, pageBounds.heightMm);
    const clampedX = clamp(item.position.x, 0, Math.max(0, pageBounds.widthMm - clampedWidth));
    const clampedY = clamp(item.position.y, 0, Math.max(0, pageBounds.heightMm - clampedHeight));

    const newSchemaItem =
      item.schemaType === 'image'
        ? {
            name: item.schemaName,
            type: 'image',
            position: { x: clampedX, y: clampedY },
            width: clampedWidth,
            height: clampedHeight,
            content: '',
          }
        : {
            name: item.schemaName,
            type: 'text',
            position: { x: clampedX, y: clampedY },
            width: clampedWidth,
            height: clampedHeight,
            fontSize: item.fontSize,
            alignment: item.alignment,
            fontName: doc.fontName || primaryFontName,
            content: item.label || item.binding.fieldCode || item.schemaName,
          };

    // 全ページ横断で同名の既存schemaがあれば他ページから取り除き、対象ページへ配置する
    for (let pIdx = 0; pIdx < nextSchemas.length; pIdx += 1) {
      if (pIdx === targetPageIndex) continue;
      const otherPage = nextSchemas[pIdx];
      if (!otherPage) continue;
      const dupIdx = otherPage.findIndex((existing) => existing.name === item.schemaName);
      if (dupIdx >= 0) {
        otherPage.splice(dupIdx, 1);
      }
    }

    const pageList = nextSchemas[targetPageIndex];
    if (!pageList) continue;
    const existingIdx = pageList.findIndex((existing) => existing.name === item.schemaName);
    if (existingIdx >= 0) {
      pageList[existingIdx] = newSchemaItem;
    } else {
      pageList.push(newSchemaItem);
    }

    bindingMap.set(item.schemaName, {
      ...item.binding,
      schemaName: item.schemaName,
    });
  }

  return {
    ...doc,
    schemas: nextSchemas,
    bindings: Array.from(bindingMap.values()),
    subtablePagination:
      applySubtablePagination && subtablePaginationSuggestion
        ? { ...subtablePaginationSuggestion }
        : doc.subtablePagination,
  };
};
