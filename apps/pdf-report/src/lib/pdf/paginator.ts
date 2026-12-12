import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { BlankPdf, Schema, Template } from '@pdfme/common';
import {
  type FieldBinding,
  type ReportTemplateDocument,
  SUBTABLE_ROW_NUMBER_COLUMN,
  type SubtablePagination,
  type SubtableRepeater,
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
  subtableCode: string,
  externalTableRows?: Readonly<Record<string, SubtableRow[]>>
): SubtableRow[] => {
  if (!subtableCode) return [];
  const field = record[subtableCode];
  if (field?.type === 'SUBTABLE' && Array.isArray(field.value)) {
    return field.value.map((row) => row.value as SubtableRow);
  }
  return externalTableRows?.[subtableCode] ?? [];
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

const resolveSubtableCellValue = async (params: {
  row: SubtableRow | undefined;
  globalRowNumber: number;
  binding: FieldBinding;
  resolveImage?: ImageDataUrlResolver;
}): Promise<string> => {
  const { row, globalRowNumber, binding, resolveImage } = params;
  if (binding.subtableColumnCode === SUBTABLE_ROW_NUMBER_COLUMN) {
    return `${binding.format.prefix}${globalRowNumber}${binding.format.suffix}`;
  }
  return resolveFieldOrImageValue({
    field: row?.[binding.subtableColumnCode],
    binding,
    resolveImage,
  });
};

/**
 * 固定枠サブテーブル列を、指定行配列と行間隔で縦方向へ展開する共通ヘルパー。
 */
const expandSubtableColumnRows = async (params: {
  rawSchema: Record<string, unknown>;
  schemaName: string;
  binding: FieldBinding;
  rows: readonly SubtableRow[];
  startGlobalRowIndex: number;
  rowHeightMm: number;
  yOffsetMm: number;
  resolveImage?: ImageDataUrlResolver;
  expandedSchemas: Record<string, unknown>[];
  input: Record<string, string>;
}): Promise<void> => {
  const {
    rawSchema,
    schemaName,
    binding,
    rows,
    startGlobalRowIndex,
    rowHeightMm,
    yOffsetMm,
    resolveImage,
    expandedSchemas,
    input,
  } = params;

  const basePos = (rawSchema.position as { x: number; y: number }) ?? { x: 0, y: 0 };

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
    const row = rows[rowIdx];
    const cellName = `${schemaName}__row_${rowIdx}`;
    expandedSchemas.push({
      ...rawSchema,
      name: cellName,
      position: {
        x: Math.max(0, basePos.x),
        y: Math.max(0, basePos.y + yOffsetMm + rowIdx * rowHeightMm),
      },
    });
    input[cellName] = await resolveSubtableCellValue({
      row,
      globalRowNumber: startGlobalRowIndex + rowIdx + 1,
      binding,
      resolveImage,
    });
  }
};

const buildTableMatrixJson = (
  record: kintoneAPI.RecordData,
  binding: FieldBinding,
  externalTableRows?: Readonly<Record<string, SubtableRow[]>>
): string => {
  const rows = extractSubtableRows(record, binding.subtableCode, externalTableRows);
  const columnCodes = binding.subtableColumnCode
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c !== '');
  const tableMatrix = rows.map((row, rowIdx) =>
    columnCodes.map((colCode) =>
      colCode === SUBTABLE_ROW_NUMBER_COLUMN
        ? `${binding.format.prefix}${rowIdx + 1}${binding.format.suffix}`
        : formatFieldValue(row[colCode], binding.format)
    )
  );
  return JSON.stringify(tableMatrix);
};

const TEXT_CAPABLE_SCHEMA_TYPES = new Set([
  'text',
  'multiVariableText',
  'table',
  'date',
  'dateTime',
  'time',
  'select',
]);

const resolveSchemaFontName = (
  rawFontName: unknown,
  primaryFontName: string,
  availableFontNames?: ReadonlySet<string>
): string => {
  if (typeof rawFontName !== 'string' || rawFontName.trim() === '') {
    return primaryFontName;
  }
  if (availableFontNames && availableFontNames.size > 0 && !availableFontNames.has(rawFontName)) {
    return primaryFontName;
  }
  return rawFontName;
};

/**
 * pdfme schema 配列上のフォント名指定を解決し、フォント未設定または
 * 読み込み済みフォントマップに存在しないフォント名（ゴシック→明朝切替やカスタムフォント変更時）を
 * 既定フォントへ安全にフォールバックする。
 */
const applyDefaultFontToSchemas = (
  schemas: readonly Record<string, unknown>[],
  primaryFontName: string,
  availableFontNames?: ReadonlySet<string>
): Schema[] =>
  schemas.map((raw) => {
    const cloned = { ...raw };
    const type = typeof cloned.type === 'string' ? cloned.type : '';
    if (TEXT_CAPABLE_SCHEMA_TYPES.has(type)) {
      cloned.fontName = resolveSchemaFontName(cloned.fontName, primaryFontName, availableFontNames);
    } else if (
      typeof cloned.fontName === 'string' &&
      cloned.fontName.trim() !== '' &&
      availableFontNames &&
      availableFontNames.size > 0 &&
      !availableFontNames.has(cloned.fontName)
    ) {
      cloned.fontName = primaryFontName;
    }

    if (type === 'table') {
      for (const styleKey of ['headStyles', 'bodyStyles'] as const) {
        const styleObj = cloned[styleKey];
        if (styleObj && typeof styleObj === 'object' && !Array.isArray(styleObj)) {
          const styleRecord = styleObj as Record<string, unknown>;
          cloned[styleKey] = {
            ...styleRecord,
            fontName: resolveSchemaFontName(
              styleRecord.fontName,
              primaryFontName,
              availableFontNames
            ),
          };
        }
      }
    }

    return cloned as unknown as Schema;
  });

/**
 * 1レコード分のテンプレート・入力データから、ページ単位の生成計画を構築する。
 *
 * - 固定枠サブテーブル改ページが有効な場合:
 *     メイン対象サブテーブル行をページ分割し、各ページの1行目プロトタイプ要素を rowHeightMm 間隔で複製展開する。
 *     2ページ目以降は続紙PDFおよび continuationSchemas（未定義時は1ページ目）を使用する。
 *     メイン以外のサブテーブル列は subtableRepeaters の設定（未設定時は先頭行）で展開する。
 * - 無効な場合:
 *     doc.schemas の各ページを使用し、subtableRepeaters に登録されたサブテーブル列を縦展開する。
 *     pdfme の table スキーマがあればサブテーブル全行を JSON 配列で渡す。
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
  /** 読み込み済みの pdfme Font マップに存在するフォント名一覧（不一致フォントの安全なフォールバック用） */
  availableFontNames?: ReadonlySet<string>;
  now?: Date;
  resolveImage?: ImageDataUrlResolver;
  /** 関連レコード一覧など、レコード外から動的に解決した行データ */
  externalTableRows?: Readonly<Record<string, SubtableRow[]>>;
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
    availableFontNames,
    resolveImage,
    externalTableRows,
  } = params;
  const now = params.now ?? new Date();
  const bindingMap = new Map<string, FieldBinding>(
    doc.bindings.map((binding) => [binding.schemaName, binding])
  );
  const repeaterMap = new Map<string, SubtableRepeater>(
    (doc.subtableRepeaters ?? []).map((r) => [r.subtableCode, r])
  );

  // ─── 固定枠サブテーブル改ページ有効時 ────────────────────────
  if (doc.subtablePagination.enabled && doc.subtablePagination.subtableCode) {
    const rows = extractSubtableRows(
      record,
      doc.subtablePagination.subtableCode,
      externalTableRows
    );
    const chunks = chunkSubtableRows(rows, doc.subtablePagination);
    const totalPages = chunks.length;

    const firstPageSchemas = (doc.schemas[0] ?? []) as Record<string, unknown>[];
    const contPageSchemas =
      doc.continuationSchemas.length > 0
        ? (doc.continuationSchemas as Record<string, unknown>[])
        : firstPageSchemas;

    const plans: ResolvedPagePlan[] = [];
    let globalRowOffset = 0;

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

        if (rawSchema.type === 'table' && binding?.subtableCode) {
          expandedSchemas.push(rawSchema);
          input[schemaName] = buildTableMatrixJson(record, binding, externalTableRows);
          continue;
        }

        if (
          binding &&
          binding.sourceType === 'subtable-column' &&
          binding.subtableCode === doc.subtablePagination.subtableCode
        ) {
          await expandSubtableColumnRows({
            rawSchema,
            schemaName,
            binding,
            rows: chunk,
            startGlobalRowIndex: globalRowOffset,
            rowHeightMm: doc.subtablePagination.rowHeightMm,
            yOffsetMm: isContinuation ? doc.subtablePagination.continuationStartYOffsetMm : 0,
            resolveImage,
            expandedSchemas,
            input,
          });
          continue;
        }

        // メイン改ページ対象とは別のサブテーブル列が配置されている場合
        if (binding && binding.sourceType === 'subtable-column' && binding.subtableCode) {
          const otherRows = extractSubtableRows(record, binding.subtableCode, externalTableRows);
          const repeater = repeaterMap.get(binding.subtableCode);
          if (repeater) {
            await expandSubtableColumnRows({
              rawSchema,
              schemaName,
              binding,
              rows: otherRows.slice(0, repeater.maxRows),
              startGlobalRowIndex: 0,
              rowHeightMm: repeater.rowHeightMm,
              yOffsetMm: 0,
              resolveImage,
              expandedSchemas,
              input,
            });
          } else if (otherRows.length > 0) {
            expandedSchemas.push(rawSchema);
            input[schemaName] = await resolveSubtableCellValue({
              row: otherRows[0],
              globalRowNumber: 1,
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
        schemas: [applyDefaultFontToSchemas(expandedSchemas, primaryFontName, availableFontNames)],
      };

      plans.push({
        pageNumber: pageIdx + 1,
        totalPages,
        template,
        input,
      });

      globalRowOffset += chunk.length;
    }

    return plans;
  }

  // ─── 通常モード（単ページ / 複数ページ / 固定枠リピーター / 白紙table自動改ページ） ────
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

      // 固定枠リピーター設定があるサブテーブル列は縦方向に複数行展開
      if (
        rawSchema.type !== 'table' &&
        binding?.sourceType === 'subtable-column' &&
        binding.subtableCode
      ) {
        const repeater = repeaterMap.get(binding.subtableCode);
        const rows = extractSubtableRows(record, binding.subtableCode, externalTableRows);
        if (repeater) {
          const baseName = totalPages > 1 ? `${origName}__p${pageIdx + 1}` : origName;
          await expandSubtableColumnRows({
            rawSchema,
            schemaName: baseName,
            binding,
            rows: rows.slice(0, repeater.maxRows),
            startGlobalRowIndex: 0,
            rowHeightMm: repeater.rowHeightMm,
            yOffsetMm: 0,
            resolveImage,
            expandedSchemas: resolvedPageSchemas,
            input,
          });
          continue;
        }
      }

      const isPageDependent =
        totalPages > 1 &&
        binding?.sourceType === 'system' &&
        (binding.systemKey === 'page' || binding.systemKey === 'pageOfTotal');
      const schemaName = isPageDependent ? `${origName}__p${pageIdx + 1}` : origName;
      resolvedPageSchemas.push(isPageDependent ? { ...rawSchema, name: schemaName } : rawSchema);

      if (rawSchema.type === 'table' && binding?.subtableCode) {
        // 白紙ベースの pdfme table スキーマへサブテーブル全行を2次元配列JSONとして投入
        input[schemaName] = buildTableMatrixJson(record, binding, externalTableRows);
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
        // リピーターも改ページも未設定のときは先頭行の値を差し込む
        const rows = extractSubtableRows(record, binding.subtableCode, externalTableRows);
        input[schemaName] =
          rows.length > 0
            ? await resolveSubtableCellValue({
                row: rows[0],
                globalRowNumber: 1,
                binding,
                resolveImage,
              })
            : '';
      }
    }
    resolvedPages.push(resolvedPageSchemas);
  }

  const template: Template = {
    basePdf: resolveBasePdfForPage(doc, basePdfBytes, continuationPdfBytes, false),
    schemas: resolvedPages.map((page) =>
      applyDefaultFontToSchemas(page, primaryFontName, availableFontNames)
    ),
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
