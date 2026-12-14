import {
  addRecord,
  downloadFile,
  getAllRecords,
  getFormFields,
  getRecord,
  type kintoneAPI,
  updateRecord,
  uploadFile,
} from '@konomi-app/kintone-utilities';
import type { TemplateAppConfig } from '@/schema/plugin-config';
import {
  createEmptyReportTemplateDocument,
  parseReportTemplateDocument,
  type ReportTemplateDocument,
  ReportTemplateDocumentSchema,
  serializeReportTemplateDocument,
} from '@/schema/report-template';

export type TemplateSummary = {
  recordId: string;
  name: string;
  hasBasePdf: boolean;
  basePdfName: string;
  hasContinuationPdf: boolean;
  hasCustomFont: boolean;
  customFontName: string;
};

export type LoadedTemplateAsset = {
  recordId: string;
  name: string;
  document: ReportTemplateDocument;
  /** 1ページ目のベースPDFバイナリ（白紙ベースの場合は null） */
  basePdfBytes: Uint8Array | null;
  basePdfName: string;
  /** 2ページ目以降の続紙PDFバイナリ（未設定の場合は null） */
  continuationPdfBytes: Uint8Array | null;
  continuationPdfName: string;
  /** 管理アプリに添付されたカスタムフォントバイナリ（未設定の場合は null） */
  customFontBytes: Uint8Array | null;
  customFontName: string;
};

type FileFieldItem = {
  fileKey: string;
  name: string;
  contentType: string;
  size: string;
};

const getFileItems = (field: kintoneAPI.field.OneOf | undefined): FileFieldItem[] => {
  if (field?.type !== 'FILE' || !Array.isArray(field.value)) {
    return [];
  }
  return field.value as FileFieldItem[];
};

const getStringValue = (field: kintoneAPI.field.OneOf | undefined): string => {
  if (!field) return '';
  if (typeof field.value === 'string') return field.value;
  return '';
};

const findFirstPdf = (items: FileFieldItem[]): FileFieldItem | undefined =>
  items.find((item) => item.name.toLowerCase().endsWith('.pdf')) ?? items[0];

const findFirstFont = (items: FileFieldItem[]): FileFieldItem | undefined =>
  items.find((item) => /\.(ttf|otf)$/i.test(item.name));

const findFirstJson = (items: FileFieldItem[]): FileFieldItem | undefined =>
  items.find((item) => item.name.toLowerCase().endsWith('.json')) ?? items[0];

const downloadAsUint8Array = async (
  fileKey: string,
  guestSpaceId?: string
): Promise<Uint8Array> => {
  const blob = await downloadFile({ fileKey, guestSpaceId });
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
};

export type TemplateSummaryAppConfig = Pick<
  TemplateAppConfig,
  'appId' | 'nameFieldCode' | 'basePdfFieldCode' | 'continuationPdfFieldCode' | 'fontFieldCode'
>;

/**
 * テンプレート管理アプリからテンプレート一覧を取得する。
 */
export const fetchTemplateSummaries = async (params: {
  templateApp: TemplateSummaryAppConfig;
  guestSpaceId?: string;
}): Promise<TemplateSummary[]> => {
  const { templateApp, guestSpaceId } = params;
  if (!templateApp.appId || !templateApp.nameFieldCode) {
    return [];
  }

  const fields = [
    '$id',
    templateApp.nameFieldCode,
    templateApp.basePdfFieldCode,
    templateApp.continuationPdfFieldCode,
    templateApp.fontFieldCode,
  ].filter((code) => code.trim() !== '');

  const records = await getAllRecords({
    app: templateApp.appId,
    fields,
    guestSpaceId,
  });

  return records.map((record) => {
    const idField = record.$id;
    const recordId = idField && typeof idField.value === 'string' ? idField.value : '';
    const name = getStringValue(record[templateApp.nameFieldCode]) || `#${recordId}`;
    const basePdf = templateApp.basePdfFieldCode
      ? findFirstPdf(getFileItems(record[templateApp.basePdfFieldCode]))
      : undefined;
    const continuationPdf = templateApp.continuationPdfFieldCode
      ? findFirstPdf(getFileItems(record[templateApp.continuationPdfFieldCode]))
      : undefined;
    const customFont = templateApp.fontFieldCode
      ? findFirstFont(getFileItems(record[templateApp.fontFieldCode]))
      : undefined;

    return {
      recordId,
      name,
      hasBasePdf: Boolean(basePdf),
      basePdfName: basePdf?.name ?? '',
      hasContinuationPdf: Boolean(continuationPdf),
      hasCustomFont: Boolean(customFont),
      customFontName: customFont?.name ?? '',
    };
  });
};

/**
 * 指定レコードIDの帳票テンプレート定義・ベースPDF・続紙PDF・カスタムフォントを一括取得する。
 */
export const loadTemplateAsset = async (params: {
  templateApp: TemplateAppConfig;
  recordId: string;
  guestSpaceId?: string;
}): Promise<LoadedTemplateAsset> => {
  const { templateApp, recordId, guestSpaceId } = params;
  const record = await getRecord({
    app: templateApp.appId,
    id: recordId,
    guestSpaceId,
  });

  const name = getStringValue(record[templateApp.nameFieldCode]) || `#${recordId}`;

  // テンプレート定義JSON（複数行テキストまたは添付JSONファイル両対応）
  let rawJson = '';
  const schemaField = record[templateApp.schemaFieldCode];
  if (schemaField?.type === 'FILE') {
    const jsonFile = findFirstJson(getFileItems(schemaField));
    if (jsonFile) {
      const blob = await downloadFile({ fileKey: jsonFile.fileKey, guestSpaceId });
      rawJson = await blob.text();
    }
  } else {
    rawJson = getStringValue(schemaField);
  }

  const parsed = parseReportTemplateDocument(rawJson);
  if (!parsed.ok) {
    throw new Error(`テンプレート定義JSONの解析に失敗しました: ${parsed.error}`);
  }

  const basePdfFile = templateApp.basePdfFieldCode
    ? findFirstPdf(getFileItems(record[templateApp.basePdfFieldCode]))
    : undefined;
  const continuationPdfFile = templateApp.continuationPdfFieldCode
    ? findFirstPdf(getFileItems(record[templateApp.continuationPdfFieldCode]))
    : undefined;
  const customFontFile = templateApp.fontFieldCode
    ? findFirstFont(getFileItems(record[templateApp.fontFieldCode]))
    : undefined;

  const [basePdfBytes, continuationPdfBytes, customFontBytes] = await Promise.all([
    basePdfFile ? downloadAsUint8Array(basePdfFile.fileKey, guestSpaceId) : Promise.resolve(null),
    continuationPdfFile
      ? downloadAsUint8Array(continuationPdfFile.fileKey, guestSpaceId)
      : Promise.resolve(null),
    customFontFile
      ? downloadAsUint8Array(customFontFile.fileKey, guestSpaceId)
      : Promise.resolve(null),
  ]);

  return {
    recordId,
    name,
    document: parsed.document,
    basePdfBytes,
    basePdfName: basePdfFile?.name ?? '',
    continuationPdfBytes,
    continuationPdfName: continuationPdfFile?.name ?? '',
    customFontBytes,
    customFontName: customFontFile?.name ?? '',
  };
};

/**
 * テンプレート管理アプリの対象レコードへテンプレート定義JSONおよび任意PDFを保存する。
 */
export const saveTemplateAsset = async (params: {
  templateApp: TemplateAppConfig;
  recordId: string;
  document: ReportTemplateDocument;
  newBasePdf?: { name: string; bytes: Uint8Array } | null;
  newContinuationPdf?: { name: string; bytes: Uint8Array } | null;
  guestSpaceId?: string;
}): Promise<void> => {
  const { templateApp, recordId, document, newBasePdf, newContinuationPdf, guestSpaceId } = params;

  const validated = ReportTemplateDocumentSchema.safeParse(document);
  if (!validated.success) {
    throw new Error(
      `テンプレート定義に不正な値が含まれています: ${validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`
    );
  }

  const { properties } = await getFormFields({
    app: templateApp.appId,
    guestSpaceId,
  });
  const schemaProp = properties[templateApp.schemaFieldCode];
  const serialized = serializeReportTemplateDocument(validated.data);

  const recordPayload: Record<string, { value: unknown }> = {};

  if (schemaProp?.type === 'FILE') {
    const blob = new Blob([serialized], { type: 'application/json' });
    const { fileKey } = await uploadFile({
      file: { name: `template-${recordId}.json`, data: blob },
      guestSpaceId,
    });
    recordPayload[templateApp.schemaFieldCode] = { value: [{ fileKey }] };
  } else {
    recordPayload[templateApp.schemaFieldCode] = { value: serialized };
  }

  if (newBasePdf && templateApp.basePdfFieldCode) {
    const pdfBlob = new Blob([new Uint8Array(newBasePdf.bytes)], { type: 'application/pdf' });
    const { fileKey } = await uploadFile({
      file: { name: newBasePdf.name, data: pdfBlob },
      guestSpaceId,
    });
    recordPayload[templateApp.basePdfFieldCode] = { value: [{ fileKey }] };
  }

  if (newContinuationPdf && templateApp.continuationPdfFieldCode) {
    const pdfBlob = new Blob([new Uint8Array(newContinuationPdf.bytes)], {
      type: 'application/pdf',
    });
    const { fileKey } = await uploadFile({
      file: { name: newContinuationPdf.name, data: pdfBlob },
      guestSpaceId,
    });
    recordPayload[templateApp.continuationPdfFieldCode] = { value: [{ fileKey }] };
  }

  await updateRecord({
    app: templateApp.appId,
    id: recordId,
    record: recordPayload,
    guestSpaceId,
  });
};

/**
 * テンプレート管理アプリに新規テンプレートレコードを作成する。
 */
export const createTemplateRecord = async (params: {
  templateApp: TemplateAppConfig;
  name: string;
  basePdf?: { name: string; bytes: Uint8Array } | null;
  document?: ReportTemplateDocument;
  guestSpaceId?: string;
}): Promise<{ recordId: string }> => {
  const { templateApp, name, basePdf, guestSpaceId } = params;
  const doc = params.document ?? createEmptyReportTemplateDocument();

  const { properties } = await getFormFields({
    app: templateApp.appId,
    guestSpaceId,
  });
  const schemaProp = properties[templateApp.schemaFieldCode];
  const serialized = serializeReportTemplateDocument(doc);

  const recordPayload: Record<string, { value: unknown }> = {
    [templateApp.nameFieldCode]: { value: name },
  };

  if (schemaProp?.type === 'FILE') {
    const blob = new Blob([serialized], { type: 'application/json' });
    const { fileKey } = await uploadFile({
      file: { name: 'template.json', data: blob },
      guestSpaceId,
    });
    recordPayload[templateApp.schemaFieldCode] = { value: [{ fileKey }] };
  } else {
    recordPayload[templateApp.schemaFieldCode] = { value: serialized };
  }

  if (basePdf && templateApp.basePdfFieldCode) {
    const pdfBlob = new Blob([new Uint8Array(basePdf.bytes)], { type: 'application/pdf' });
    const { fileKey } = await uploadFile({
      file: { name: basePdf.name, data: pdfBlob },
      guestSpaceId,
    });
    recordPayload[templateApp.basePdfFieldCode] = { value: [{ fileKey }] };
  }

  const { id } = await addRecord({
    app: templateApp.appId,
    record: recordPayload,
    guestSpaceId,
  });

  return { recordId: id };
};
