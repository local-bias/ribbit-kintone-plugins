import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { BlankPdf, Schema, Template } from '@pdfme/common';
import type {
  FieldBinding,
  ReportTemplateDocument,
  SubtablePagination,
} from '@/schema/report-template';
import {
  extractAttachmentFileKey,
  formatFieldValue,
  resolveSystemBindingValue,
  type SystemContext,
} from './formatter';

export type SubtableRow = Record<string, kintoneAPI.field.OneOf>;

export type ResolvedPagePlan = {
  pageNumber: number;
  totalPages: number;
  template: Template;
  input: Record<string, string>;
};

export type ImageDataUrlResolver = (fileKey: string) => Promise<string | null>;

/**
 * サブテーブルの行配列を1ページ目・続紙ページの固定枠行数でチャンク分割する。
 * 0行のときも最低1ページ（空チャンク）を返す。
 */
export const chunkSubtableRows = <T>(
  rows: readonly T[],
  pagination: Pick<SubtablePagination, 'rowsPerFirstPage' | 'rowsPerContinuationPage'>
): T[][] => {
  if (rows.length === 0) {
    return [[]];
  }
  const firstLimit = Math.max(1, pagination.rowsPerFirstPage);
  const contLimit = Math.max(1, pagination.rowsPerContinuationPage);

  const chunks: T[][] = [rows.slice(0, firstLimit)];
  let cursor = firstLimit;
  while (cursor < rows.length) {
    chunks.push(rows.slice(cursor, cursor + contLimit));
    cursor += contLimit;
  }
  return chunks;
};

const extractSubtableRows = (
  record: kintoneAPI.RecordData,
  subtableCode: string
): SubtableRow[] => {
  if (!subtableCode) return [];
  const field = record[subtableCode];
  if (field?.type !== 'SUBTABLE' || !Array.isArray(field.value)) {
    return [];
  }
  return field.value.map((row) => row.value as SubtableRow);
};

const resolveBasePdfForPage = (
  doc: ReportTemplateDocument,
  basePdfBytes: Uint8Array | null,
  continuationPdfBytes: Uint8Array | null,
  isContinuation: boolean
): Template['basePdf'] => {
  const chosen = isContinuation ? (continuationPdfBytes ?? basePdfBytes) : basePdfBytes;
  if (chosen && chosen.byteLength > 0) {
    return new Uint8Array(chosen);
  }
  return {
    width: doc.blankPage.width,
    height: doc.blankPage.height,
    padding: doc.blankPage.padding,
  } satisfies BlankPdf;
};

const resolveFieldOrImageValue = async (params: {
  field: kintoneAPI.field.OneOf | undefined;
  binding: FieldBinding;
  resolveImage?: ImageDataUrlResolver;
}): Promise<string> => {
  const { field, binding, resolveImage } = params;
  if (binding.format.kind === 'image') {
    const fileKey = extractAttachmentFileKey(field, binding.format.attachmentIndex);
    if (!fileKey || !resolveImage) return '';
    return (await resolveImage(fileKey)) ?? '';
  }
  return formatFieldValue(field, binding.format);
};

/**
 * pdfme schema 配列上のフォント名指定を解決し、フォント未設定のテキスト要素に既定フォントを補完する。
 */
const applyDefaultFontToSchemas = (
  schemas: readonly Record<string, unknown>[],
  primaryFontName: string
): Schema[] =>
  schemas.map((raw) => {
    const cloned = { ...raw };
    const type = cloned.type;
    if (
      (type === 'text' ||
        type === 'multiVariableText' ||
        type === 'table' ||
        type === 'date' ||
        type === 'dateTime' ||
        type === 'time' ||
        type === 'select') &&
      (!cloned.fontName || cloned.fontName === '')
    ) {
      cloned.fontName = primaryFontName;
    }
    return cloned as unknown as Schema;
  });

/**
 * 1レコード分のテンプレート・入力データから、ページ単位の生成計画を構築する。
 *
 * - 固定枠サブテーブル改ページが有効な場合:
 *     サブテーブル行をページ分割し、各ページの1行目プロトタイプ要素を rowHeightMm 間隔で複製展開する。
 *     2ページ目以降は続紙PDFおよび continuationSchemas（未定義時は1ページ目）を使用する。
 * - 無効な場合:
 *     doc.schemas の各ページをそのまま使用し、pdfme の table スキーマがあればサブテーブル全行を JSON 配列で渡す。
 */
export const buildRecordPagePlans = async (params: {
  document: ReportTemplateDocument;
  record: kintoneAPI.RecordData;
  recordId: string;
  appId: string;
  templateName: string;
  basePdfBytes: Uint8Array | null;
  continuationPdfBytes: Uint8Array | null;
  primaryFontName: string;
  now?: Date;
  resolveImage?: ImageDataUrlResolver;
}): Promise<ResolvedPagePlan[]> => {
  const {
    document: doc,
    record,
    recordId,
    appId,
    templateName,
    basePdfBytes,
    continuationPdfBytes,
    primaryFontName,
    resolveImage,
  } = params;
  const now = params.now ?? new Date();
  const bindingMap = new Map<string, FieldBinding>(
    doc.bindings.map((binding) => [binding.schemaName, binding])
  );

  // ─── 固定枠サブテーブル改ページ有効時 ────────────────────────
  if (doc.subtablePagination.enabled && doc.subtablePagination.subtableCode) {
    const rows = extractSubtableRows(record, doc.subtablePagination.subtableCode);
    const chunks = chunkSubtableRows(rows, doc.subtablePagination);
    const totalPages = chunks.length;

    const firstPageSchemas = (doc.schemas[0] ?? []) as Record<string, unknown>[];
    const contPageSchemas =
      doc.continuationSchemas.length > 0
        ? (doc.continuationSchemas as Record<string, unknown>[])
        : firstPageSchemas;

    const plans: ResolvedPagePlan[] = [];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
      const isContinuation = pageIdx > 0;
      const chunk = chunks[pageIdx] ?? [];
      const baseSchemas = isContinuation ? contPageSchemas : firstPageSchemas;
      const expandedSchemas: Record<string, unknown>[] = [];
      const input: Record<string, string> = {};
      const sysCtx: SystemContext = {
        page: pageIdx + 1,
        totalPages,
        now,
        recordId,
        appId,
        templateName,
      };

      for (const rawSchema of baseSchemas) {
        const schemaName = String(rawSchema.name ?? '');
        const binding = bindingMap.get(schemaName);

        if (
          binding &&
          binding.sourceType === 'subtable-column' &&
          binding.subtableCode === doc.subtablePagination.subtableCode
        ) {
          // 1行目プロトタイプ要素をチャンク内の行数ぶんだけ縦方向へ展開
          const basePos = (rawSchema.position as { x: number; y: number }) ?? { x: 0, y: 0 };
          const yOffset = isContinuation ? doc.subtablePagination.continuationStartYOffsetMm : 0;

          for (let rowIdx = 0; rowIdx < chunk.length; rowIdx += 1) {
            const row = chunk[rowIdx];
            const cellName = `${schemaName}__row_${rowIdx}`;
            expandedSchemas.push({
              ...rawSchema,
              name: cellName,
              position: {
                x: Math.max(0, basePos.x),
                y: Math.max(0, basePos.y + yOffset + rowIdx * doc.subtablePagination.rowHeightMm),
              },
            });
            input[cellName] = await resolveFieldOrImageValue({
              field: row?.[binding.subtableColumnCode],
              binding,
              resolveImage,
            });
          }
          continue;
        }

        // サブテーブル以外の通常要素
        expandedSchemas.push(rawSchema);

        if (!binding) {
          if (typeof rawSchema.content === 'string') {
            input[schemaName] = rawSchema.content;
          }
          continue;
        }

        if (binding.sourceType === 'static') {
          input[schemaName] = typeof rawSchema.content === 'string' ? rawSchema.content : '';
        } else if (binding.sourceType === 'system') {
          input[schemaName] = resolveSystemBindingValue(binding.systemKey, binding.format, sysCtx);
        } else if (binding.sourceType === 'field') {
          input[schemaName] = await resolveFieldOrImageValue({
            field: record[binding.fieldCode],
            binding,
            resolveImage,
          });
        }
      }

      const template: Template = {
        basePdf: resolveBasePdfForPage(doc, basePdfBytes, continuationPdfBytes, isContinuation),
        schemas: [applyDefaultFontToSchemas(expandedSchemas, primaryFontName)],
      };

      plans.push({
        pageNumber: pageIdx + 1,
        totalPages,
        template,
        input,
      });
    }

    return plans;
  }

  // ─── 通常モード（単ページ / pdfmeネイティブ複数ページ / 白紙table自動改ページ） ────
  const rawPages = (doc.schemas.length > 0 ? doc.schemas : [[]]) as Record<string, unknown>[][];
  const totalPages = rawPages.length;
  const input: Record<string, string> = {};
  const sysCtx: SystemContext = {
    page: 1,
    totalPages,
    now,
    recordId,
    appId,
    templateName,
  };

  const resolvedPages: Record<string, unknown>[][] = [];

  for (let pageIdx = 0; pageIdx < rawPages.length; pageIdx += 1) {
    const pageSchemas = rawPages[pageIdx] ?? [];
    const pageSysCtx: SystemContext = { ...sysCtx, page: pageIdx + 1 };
    const resolvedPageSchemas: Record<string, unknown>[] = [];

    for (const rawSchema of pageSchemas) {
      const origName = String(rawSchema.name ?? '');
      const binding = bindingMap.get(origName);
      const isPageDependent =
        totalPages > 1 &&
        binding?.sourceType === 'system' &&
        (binding.systemKey === 'page' || binding.systemKey === 'pageOfTotal');
      const schemaName = isPageDependent ? `${origName}__p${pageIdx + 1}` : origName;
      resolvedPageSchemas.push(isPageDependent ? { ...rawSchema, name: schemaName } : rawSchema);

      if (rawSchema.type === 'table' && binding?.subtableCode) {
        // 白紙ベースの pdfme table スキーマへサブテーブル全行を2次元配列JSONとして投入
        const rows = extractSubtableRows(record, binding.subtableCode);
        const columnCodes = binding.subtableColumnCode
          .split(',')
          .map((c) => c.trim())
          .filter((c) => c !== '');
        const tableMatrix = rows.map((row) =>
          columnCodes.map((colCode) => formatFieldValue(row[colCode], binding.format))
        );
        input[schemaName] = JSON.stringify(tableMatrix);
        continue;
      }

      if (!binding) {
        if (typeof rawSchema.content === 'string') {
          input[schemaName] = rawSchema.content;
        }
        continue;
      }

      if (binding.sourceType === 'static') {
        input[schemaName] = typeof rawSchema.content === 'string' ? rawSchema.content : '';
      } else if (binding.sourceType === 'system') {
        input[schemaName] = resolveSystemBindingValue(
          binding.systemKey,
          binding.format,
          pageSysCtx
        );
      } else if (binding.sourceType === 'field') {
        input[schemaName] = await resolveFieldOrImageValue({
          field: record[binding.fieldCode],
          binding,
          resolveImage,
        });
      } else if (binding.sourceType === 'subtable-column') {
        // 固定枠改ページ無効時は先頭行の値を差し込む
        const firstRow = extractSubtableRows(record, binding.subtableCode)[0];
        input[schemaName] = await resolveFieldOrImageValue({
          field: firstRow?.[binding.subtableColumnCode],
          binding,
          resolveImage,
        });
      }
    }
    resolvedPages.push(resolvedPageSchemas);
  }

  const template: Template = {
    basePdf: resolveBasePdfForPage(doc, basePdfBytes, continuationPdfBytes, false),
    schemas: resolvedPages.map((page) => applyDefaultFontToSchemas(page, primaryFontName)),
  };

  return [
    {
      pageNumber: 1,
      totalPages,
      template,
      input,
    },
  ];
};
