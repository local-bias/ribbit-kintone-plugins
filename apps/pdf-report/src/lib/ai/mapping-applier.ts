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

/**
 * AIのテキスト応答からJSONオブジェクトを抽出し、AiMappingResponseSchema で検証・正規化する。
 */
export const parseAiMappingJsonText = (rawText: string): AiMappingResponse => {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? (fenced[1] ?? '').trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace < firstBrace) {
    throw new Error('AIの応答からJSONオブジェクトを検出できませんでした');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch (error) {
    throw new Error(
      `AIの応答JSONの構文解析に失敗しました: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const validated = AiMappingResponseSchema.safeParse(parsedJson);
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
