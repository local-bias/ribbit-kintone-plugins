import type { BlankPdf, Schema, Template } from '@pdfme/common';
import { z } from 'zod';

/**
 * テンプレート管理アプリのレコードに保存する帳票定義JSONスキーマ。
 * プラグイン設定(256KB制限)から分離し、管理アプリ側でバージョン管理・複数アプリ共有を可能にする。
 */

export const DateFormatPatternSchema = z.enum([
  'yyyy/MM/dd',
  'yyyy-MM-dd',
  'yyyy年M月d日',
  'wareki-short',
  'wareki-long',
  'yyyy/MM/dd HH:mm',
  'yyyy年M月d日 HH:mm',
]);
export type DateFormatPattern = z.infer<typeof DateFormatPatternSchema>;

export const RoundingModeSchema = z.enum(['round', 'floor', 'ceil']);
export type RoundingMode = z.infer<typeof RoundingModeSchema>;

export const FieldFormatKindSchema = z.enum([
  'text',
  'number',
  'date',
  'datetime',
  'image',
  'page-number',
  'static',
]);
export type FieldFormatKind = z.infer<typeof FieldFormatKindSchema>;

export const FieldFormatSchema = z.object({
  kind: FieldFormatKindSchema.default('text'),
  /** 数値の3桁カンマ区切り */
  thousandsSeparator: z.boolean().default(true),
  /** 小数点以下の桁数（nullで元データのまま） */
  decimalPlaces: z.number().int().min(0).max(6).nullable().default(null),
  /** 端数処理 */
  roundingMode: RoundingModeSchema.default('round'),
  /** 接頭辞（例: ¥） */
  prefix: z.string().default(''),
  /** 接尾辞（例: 円、様） */
  suffix: z.string().default(''),
  /** 日付・日時のフォーマット */
  dateFormat: DateFormatPatternSchema.default('yyyy/MM/dd'),
  /** ページ番号テンプレート */
  pageNumberTemplate: z.string().default('{{page}} / {{totalPages}}'),
  /** チェックボックス等の配列結合セパレータ */
  arraySeparator: z.string().default('、'),
  /** 添付ファイルフィールドから差し込む画像のインデックス（0始まり） */
  attachmentIndex: z.number().int().min(0).default(0),
});
export type FieldFormat = z.infer<typeof FieldFormatSchema>;

export const SystemBindingKeySchema = z.enum([
  'page',
  'totalPages',
  'pageOfTotal',
  'today',
  'now',
  'recordId',
  'appId',
  'templateName',
]);
export type SystemBindingKey = z.infer<typeof SystemBindingKeySchema>;

export const FieldBindingSchema = z.object({
  /** pdfme schema 内の name と1対1で対応 */
  schemaName: z.string().min(1),
  /** データの取得元種別 */
  sourceType: z.enum(['field', 'subtable-column', 'system', 'static']).default('field'),
  /** 通常フィールドコード（sourceType === 'field'） */
  fieldCode: z.string().default(''),
  /** サブテーブルフィールドコード（sourceType === 'subtable-column'） */
  subtableCode: z.string().default(''),
  /** サブテーブル内の列フィールドコード */
  subtableColumnCode: z.string().default(''),
  /** システム値キー（sourceType === 'system'） */
  systemKey: SystemBindingKeySchema.default('pageOfTotal'),
  /** 書式設定 */
  format: FieldFormatSchema.default(() => createDefaultFieldFormat()),
});
export type FieldBinding = z.infer<typeof FieldBindingSchema>;

/** サブテーブル行の通し番号（1, 2, 3...）を差し込むための仮想列コード */
export const SUBTABLE_ROW_NUMBER_COLUMN = '__rowNumber__';

export const SubtablePaginationSchema = z.object({
  /** 固定枠サブテーブルの自動改ページを有効にするか */
  enabled: z.boolean().default(false),
  /** 対象サブテーブルのフィールドコード */
  subtableCode: z.string().default(''),
  /** 1ページ目の最大描画行数 */
  rowsPerFirstPage: z.number().int().min(1).max(100).default(10),
  /** 2ページ目以降（続紙）の最大描画行数 */
  rowsPerContinuationPage: z.number().int().min(1).max(100).default(15),
  /** 各行の縦間隔（mm） */
  rowHeightMm: z.number().positive().max(100).default(8),
  /** 続紙での1行目開始Y座標の補正（mm） */
  continuationStartYOffsetMm: z.number().min(-250).max(250).default(0),
});
export type SubtablePagination = z.infer<typeof SubtablePaginationSchema>;

/** 改ページ対象外のサブテーブル（または改ページ無効時）を固定枠内で複数行展開する設定 */
export const SubtableRepeaterSchema = z.object({
  subtableCode: z.string().min(1),
  /** 描画する最大行数 */
  maxRows: z.number().int().min(1).max(100).default(10),
  /** 各行の縦間隔（mm） */
  rowHeightMm: z.number().positive().max(100).default(8),
});
export type SubtableRepeater = z.infer<typeof SubtableRepeaterSchema>;

export const BlankPageConfigSchema = z.object({
  width: z.number().positive().default(210),
  height: z.number().positive().default(297),
  padding: z.tuple([z.number(), z.number(), z.number(), z.number()]).default([10, 10, 10, 10]),
});
export type BlankPageConfig = z.infer<typeof BlankPageConfigSchema>;

/** pdfme schema 要素の緩やかな検証（プラグイン種別ごとに属性が異なるため passthrough） */
const PdfmeSchemaItemSchema = z
  .object({
    name: z.string(),
    type: z.string(),
    position: z.object({ x: z.number(), y: z.number() }),
    width: z.number(),
    height: z.number(),
  })
  .passthrough();

export const ReportTemplateDocumentSchema = z.object({
  version: z.literal(1).default(1),
  /** 白紙ベース利用時のページ寸法（ベースPDF添付がある場合はそちらが優先される） */
  blankPage: BlankPageConfigSchema.default(() => ({
    width: 210,
    height: 297,
    padding: [10, 10, 10, 10] as [number, number, number, number],
  })),
  /** pdfme のページごと schema 配列 */
  schemas: z.array(z.array(PdfmeSchemaItemSchema)).default([[]]),
  /** 続紙用の独自 schema（空配列のときは1ページ目の schema を再利用） */
  continuationSchemas: z.array(PdfmeSchemaItemSchema).default([]),
  /** pdfme の schema名 → kintoneフィールド・書式へのバインディング定義 */
  bindings: z.array(FieldBindingSchema).default([]),
  /** 既存PDF下敷き時の固定枠サブテーブル改ページ設定 */
  subtablePagination: SubtablePaginationSchema.default(() => createDefaultSubtablePagination()),
  /** 追加サブテーブル（または改ページ無効時）の固定枠複数行展開設定 */
  subtableRepeaters: z.array(SubtableRepeaterSchema).default([]),
  /** このテンプレートで使用するフォント名（未指定なら共通設定の既定フォント） */
  fontName: z.string().default(''),
});
export type ReportTemplateDocument = z.infer<typeof ReportTemplateDocumentSchema>;

export const createDefaultFieldFormat = (kind: FieldFormatKind = 'text'): FieldFormat => ({
  kind,
  thousandsSeparator: true,
  decimalPlaces: null,
  roundingMode: 'round',
  prefix: '',
  suffix: '',
  dateFormat: 'yyyy/MM/dd',
  pageNumberTemplate: '{{page}} / {{totalPages}}',
  arraySeparator: '、',
  attachmentIndex: 0,
});

export const createDefaultSubtablePagination = (): SubtablePagination => ({
  enabled: false,
  subtableCode: '',
  rowsPerFirstPage: 10,
  rowsPerContinuationPage: 15,
  rowHeightMm: 8,
  continuationStartYOffsetMm: 0,
});

export const createEmptyReportTemplateDocument = (): ReportTemplateDocument => ({
  version: 1,
  blankPage: {
    width: 210,
    height: 297,
    padding: [10, 10, 10, 10],
  },
  schemas: [[]],
  continuationSchemas: [],
  bindings: [],
  subtablePagination: createDefaultSubtablePagination(),
  subtableRepeaters: [],
  fontName: '',
});

/**
 * JSON文字列から安全に ReportTemplateDocument を復元する。
 * 空文字や不正JSONの場合はデフォルト値またはエラーを返す。
 */
export const parseReportTemplateDocument = (
  raw: string
): { ok: true; document: ReportTemplateDocument } | { ok: false; error: string } => {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { ok: true, document: createEmptyReportTemplateDocument() };
  }
  try {
    const json: unknown = JSON.parse(trimmed);
    const parsed = ReportTemplateDocumentSchema.safeParse(json);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues.map((i) => i.message).join(', ') };
    }
    return { ok: true, document: parsed.data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid JSON',
    };
  }
};

export const serializeReportTemplateDocument = (doc: ReportTemplateDocument): string =>
  JSON.stringify(doc, null, 2);

/**
 * ReportTemplateDocument と任意のベースPDFデータから pdfme の Template を構築する。
 */
export const toPdfmeTemplate = (
  doc: ReportTemplateDocument,
  basePdf?: Uint8Array | string | null
): Template => {
  const resolvedBasePdf: Template['basePdf'] =
    basePdf && (typeof basePdf === 'string' ? basePdf.length > 0 : basePdf.byteLength > 0)
      ? typeof basePdf === 'string'
        ? basePdf
        : new Uint8Array(basePdf)
      : ({
          width: doc.blankPage.width,
          height: doc.blankPage.height,
          padding: doc.blankPage.padding,
        } satisfies BlankPdf);

  const schemas = (doc.schemas.length > 0 ? doc.schemas : [[]]) as unknown as Schema[][];
  return {
    basePdf: resolvedBasePdf,
    schemas,
  };
};
