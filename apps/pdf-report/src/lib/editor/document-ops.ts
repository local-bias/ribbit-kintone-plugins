import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { KintoneFieldSummary } from '@/lib/ai/mapping-types';
import type { PdfAcroFormField } from '@/lib/ai/pdf-analyzer';
import type { SubtableRow } from '@/lib/pdf/paginator';
import type { ExternalTableRowsMap } from '@/lib/reference-table';
import {
  createDefaultFieldFormat,
  type FieldBinding,
  type FieldFormatKind,
  type ReportTemplateDocument,
  SUBTABLE_ROW_NUMBER_COLUMN,
  type SubtablePagination,
  type SubtableRepeater,
  type SystemBindingKey,
} from '@/schema/report-template';
import { clamp, clampRectToPage, roundMm } from './geometry';
import type { EditorPageTarget, EditorSchemaItem, PageMetrics, PaletteDragPayload } from './types';

export const SYSTEM_BINDING_OPTIONS: ReadonlyArray<{
  key: SystemBindingKey;
  label: string;
  sampleText: string;
  defaultKind: FieldFormatKind;
}> = [
  {
    key: 'pageOfTotal',
    label: 'ページ番号 / 総ページ数',
    sampleText: '1 / 3',
    defaultKind: 'page-number',
  },
  { key: 'page', label: '現在ページ番号', sampleText: '1', defaultKind: 'text' },
  { key: 'totalPages', label: '総ページ数', sampleText: '3', defaultKind: 'text' },
  { key: 'today', label: '出力日', sampleText: '2026/12/12', defaultKind: 'date' },
  { key: 'now', label: '出力日時', sampleText: '2026/12/12 09:30', defaultKind: 'datetime' },
  { key: 'recordId', label: 'レコードID', sampleText: '#1001', defaultKind: 'text' },
  { key: 'appId', label: 'アプリID', sampleText: '123', defaultKind: 'text' },
  {
    key: 'templateName',
    label: 'テンプレート名',
    sampleText: '帳票テンプレート',
    defaultKind: 'text',
  },
];

export const inferFormatKind = (kintoneType: string): FieldFormatKind => {
  switch (kintoneType) {
    case 'NUMBER':
    case 'CALC':
      return 'number';
    case 'DATE':
      return 'date';
    case 'DATETIME':
    case 'CREATED_TIME':
    case 'UPDATED_TIME':
      return 'datetime';
    case 'FILE':
      return 'image';
    default:
      return 'text';
  }
};

export const collectAllSchemaNames = (doc: ReportTemplateDocument): Set<string> => {
  const names = new Set<string>();
  for (const page of doc.schemas) {
    for (const item of page) {
      if (item.name) names.add(item.name);
    }
  }
  for (const item of doc.continuationSchemas) {
    if (item.name) names.add(item.name);
  }
  return names;
};

export const generateUniqueSchemaName = (
  doc: ReportTemplateDocument,
  rawBaseName: string,
  extraUsed?: ReadonlySet<string>
): string => {
  const used = collectAllSchemaNames(doc);
  if (extraUsed) {
    for (const name of extraUsed) used.add(name);
  }
  const sanitized =
    rawBaseName
      .trim()
      .replace(/[^\p{L}\p{N}_-]/gu, '_')
      .replace(/^_+|_+$/g, '') || 'item';
  if (!used.has(sanitized)) return sanitized;
  let seq = 2;
  while (used.has(`${sanitized}_${seq}`)) {
    seq += 1;
  }
  return `${sanitized}_${seq}`;
};

export const getSchemasForTarget = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget
): readonly EditorSchemaItem[] => {
  if (target.kind === 'continuation') {
    return doc.continuationSchemas;
  }
  return doc.schemas[target.pageIndex] ?? [];
};

export const setSchemasForTarget = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget,
  items: readonly EditorSchemaItem[]
): ReportTemplateDocument => {
  if (target.kind === 'continuation') {
    return {
      ...doc,
      continuationSchemas: [...items],
    };
  }
  const nextPages = (doc.schemas.length > 0 ? doc.schemas : [[]]).map((page) => [...page]);
  while (nextPages.length <= target.pageIndex) {
    nextPages.push([]);
  }
  nextPages[target.pageIndex] = [...items];
  return {
    ...doc,
    schemas: nextPages,
  };
};

export const updateSchemasForTarget = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget,
  updater: (items: readonly EditorSchemaItem[]) => EditorSchemaItem[]
): ReportTemplateDocument => {
  const current = getSchemasForTarget(doc, target);
  return setSchemasForTarget(doc, target, updater(current));
};

export const upsertBindingInDocument = (
  doc: ReportTemplateDocument,
  nextBinding: FieldBinding
): ReportTemplateDocument => {
  const exists = doc.bindings.some((b) => b.schemaName === nextBinding.schemaName);
  const nextBindings = exists
    ? doc.bindings.map((b) => (b.schemaName === nextBinding.schemaName ? nextBinding : b))
    : [...doc.bindings, nextBinding];
  return { ...doc, bindings: nextBindings };
};

export const removeBindingFromDocument = (
  doc: ReportTemplateDocument,
  schemaName: string
): ReportTemplateDocument => ({
  ...doc,
  bindings: doc.bindings.filter((b) => b.schemaName !== schemaName),
});

export const cleanOrphanedBindings = (doc: ReportTemplateDocument): ReportTemplateDocument => {
  const activeNames = collectAllSchemaNames(doc);
  return {
    ...doc,
    bindings: doc.bindings.filter((b) => activeNames.has(b.schemaName)),
  };
};

export const renameSchemaItemInDocument = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget,
  oldName: string,
  rawNewName: string
):
  | { ok: true; document: ReportTemplateDocument; newName: string }
  | { ok: false; error: string } => {
  const trimmed = rawNewName.trim();
  if (!trimmed) {
    return { ok: false, error: '要素名を入力してください' };
  }
  if (trimmed === oldName) {
    return { ok: true, document: doc, newName: oldName };
  }
  const existing = collectAllSchemaNames(doc);
  if (existing.has(trimmed)) {
    return { ok: false, error: `要素名「${trimmed}」は既に使用されています` };
  }

  const updatedDoc = updateSchemasForTarget(doc, target, (items) =>
    items.map((item) => (item.name === oldName ? { ...item, name: trimmed } : item))
  );

  // 他ページに同名が残る場合は元バインディングを保持しつつ、新名称へバインディングを複製する
  const stillReferencedElsewhere = collectAllSchemaNames(updatedDoc).has(oldName);
  const existingOldBinding = updatedDoc.bindings.find((b) => b.schemaName === oldName);
  const nextBindings = stillReferencedElsewhere
    ? existingOldBinding
      ? [
          ...updatedDoc.bindings,
          {
            ...existingOldBinding,
            schemaName: trimmed,
            format: { ...existingOldBinding.format },
          },
        ]
      : updatedDoc.bindings
    : updatedDoc.bindings.map((b) =>
        b.schemaName === oldName ? { ...b, schemaName: trimmed } : b
      );

  return {
    ok: true,
    document: { ...updatedDoc, bindings: nextBindings },
    newName: trimmed,
  };
};

export const deleteSchemaItemsFromDocument = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget,
  namesToDelete: ReadonlySet<string>
): ReportTemplateDocument => {
  if (namesToDelete.size === 0) return doc;
  const updated = updateSchemasForTarget(doc, target, (items) =>
    items.filter((item) => !namesToDelete.has(item.name))
  );
  return cleanOrphanedBindings(updated);
};

export const duplicateSchemaItemsInDocument = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget,
  namesToDuplicate: ReadonlySet<string>,
  page: PageMetrics
): { document: ReportTemplateDocument; createdNames: string[] } => {
  const current = getSchemasForTarget(doc, target);
  const targets = current.filter((item) => namesToDuplicate.has(item.name));
  if (targets.length === 0) {
    return { document: doc, createdNames: [] };
  }

  const bindingMap = new Map(doc.bindings.map((b) => [b.schemaName, b]));
  const extraUsed = new Set<string>();
  const appendedItems: EditorSchemaItem[] = [];
  const appendedBindings: FieldBinding[] = [];
  const createdNames: string[] = [];

  for (const item of targets) {
    const newName = generateUniqueSchemaName(doc, `${item.name}_copy`, extraUsed);
    extraUsed.add(newName);
    createdNames.push(newName);

    const clamped = clampRectToPage(
      {
        x: item.position.x + 4,
        y: item.position.y + 4,
        width: item.width,
        height: item.height,
      },
      page,
      item.type === 'line' ? 0.3 : 3,
      item.type === 'line' ? 0.3 : 2.5
    );

    appendedItems.push({
      ...item,
      name: newName,
      position: { x: clamped.x, y: clamped.y },
      width: clamped.width,
      height: clamped.height,
    });

    const origBinding = bindingMap.get(item.name);
    if (origBinding) {
      appendedBindings.push({
        ...origBinding,
        schemaName: newName,
        format: { ...origBinding.format },
      });
    }
  }

  const nextDoc = setSchemasForTarget(doc, target, [...current, ...appendedItems]);
  return {
    document: {
      ...nextDoc,
      bindings: [...nextDoc.bindings, ...appendedBindings],
    },
    createdNames,
  };
};

export const reorderSchemaItemInDocument = (
  doc: ReportTemplateDocument,
  target: EditorPageTarget,
  schemaName: string,
  direction: 'front' | 'back' | 'forward' | 'backward'
): ReportTemplateDocument =>
  updateSchemasForTarget(doc, target, (items) => {
    const idx = items.findIndex((item) => item.name === schemaName);
    if (idx === -1) return [...items];
    const next = [...items];
    const [removed] = next.splice(idx, 1);
    if (!removed) return [...items];

    switch (direction) {
      case 'front':
        next.push(removed);
        break;
      case 'back':
        next.unshift(removed);
        break;
      case 'forward':
        next.splice(Math.min(next.length, idx + 1), 0, removed);
        break;
      case 'backward':
        next.splice(Math.max(0, idx - 1), 0, removed);
        break;
    }
    return next;
  });

/**
 * 続紙専用レイアウトを 1 ページ目のコピーから初期化する。
 */
export const initializeContinuationFromFirstPage = (
  doc: ReportTemplateDocument
): ReportTemplateDocument => {
  const firstPage = doc.schemas[0] ?? [];
  return {
    ...doc,
    continuationSchemas: firstPage.map((item) => ({
      ...item,
      position: { ...item.position },
    })),
  };
};

/**
 * 自動改ページ設定を更新する。有効かつ対象サブテーブルが指定された場合は、
 * 同じサブテーブルが subtableRepeaters に二重登録されないよう自動除外する。
 */
export const updateSubtablePagination = (
  doc: ReportTemplateDocument,
  patch: Partial<SubtablePagination>
): ReportTemplateDocument => {
  const nextPag: SubtablePagination = {
    ...doc.subtablePagination,
    ...patch,
  };
  const nextRepeaters =
    nextPag.enabled && nextPag.subtableCode
      ? (doc.subtableRepeaters ?? []).filter((r) => r.subtableCode !== nextPag.subtableCode)
      : (doc.subtableRepeaters ?? []);
  return {
    ...doc,
    subtablePagination: nextPag,
    subtableRepeaters: nextRepeaters,
  };
};

/**
 * サブテーブル列を配置した際、複数行展開設定が未構成なら自動有効化する。
 * - 既に自動改ページ対象またはリピーター登録済み: 既存設定を尊重し変更しない
 * - 単ページ構成かつ改ページ対象が未選択（allowPagination=true）: 自動改ページを有効化
 * - 複数ページ構成・2ページ目以降・既に別サブテーブルが改ページ対象: 固定枠リピーターへ自動登録
 */
export const ensureSubtableMultiRowConfig = (
  doc: ReportTemplateDocument,
  subtableCode: string,
  options?: { allowPagination?: boolean }
): { document: ReportTemplateDocument; autoConfigured: 'pagination' | 'repeater' | null } => {
  if (!subtableCode) {
    return { document: doc, autoConfigured: null };
  }
  if (doc.subtablePagination.enabled && doc.subtablePagination.subtableCode === subtableCode) {
    return { document: doc, autoConfigured: null };
  }
  const repeaters = doc.subtableRepeaters ?? [];
  if (repeaters.some((r) => r.subtableCode === subtableCode)) {
    return { document: doc, autoConfigured: null };
  }
  const allowPagination = options?.allowPagination ?? true;
  if (allowPagination && doc.subtablePagination.subtableCode === '') {
    return {
      document: updateSubtablePagination(doc, {
        enabled: true,
        subtableCode,
      }),
      autoConfigured: 'pagination',
    };
  }
  return {
    document: {
      ...doc,
      subtableRepeaters: [...repeaters, { subtableCode, maxRows: 5, rowHeightMm: 8 }],
    },
    autoConfigured: 'repeater',
  };
};

export const upsertSubtableRepeater = (
  doc: ReportTemplateDocument,
  repeater: SubtableRepeater
): ReportTemplateDocument => {
  const current = doc.subtableRepeaters ?? [];
  const exists = current.some((r) => r.subtableCode === repeater.subtableCode);
  return {
    ...doc,
    subtableRepeaters: exists
      ? current.map((r) => (r.subtableCode === repeater.subtableCode ? repeater : r))
      : [...current, repeater],
  };
};

export const removeSubtableRepeater = (
  doc: ReportTemplateDocument,
  subtableCode: string
): ReportTemplateDocument => ({
  ...doc,
  subtableRepeaters: (doc.subtableRepeaters ?? []).filter((r) => r.subtableCode !== subtableCode),
});

/**
 * パレットからのクリック配置 / ドラッグ＆ドロップ配置で新しい要素とバインディングを生成しドキュメントへ追加する。
 */
export const addItemFromPalettePayload = (params: {
  doc: ReportTemplateDocument;
  target: EditorPageTarget;
  payload: PaletteDragPayload;
  page: PageMetrics;
  primaryFontName: string;
  dropPointMm?: { x: number; y: number } | null;
  totalPages?: number;
}): {
  document: ReportTemplateDocument;
  createdName: string;
  autoConfiguredSubtable: 'pagination' | 'repeater' | null;
} => {
  const { doc, target, payload, page, primaryFontName, dropPointMm, totalPages = 1 } = params;
  const currentItems = getSchemasForTarget(doc, target);
  const offsetIndex = currentItems.length % 12;
  const resolvedFont = doc.fontName || primaryFontName;

  const resolveRect = (
    width: number,
    height: number,
    minW = 3,
    minH = 2.5
  ): { x: number; y: number; width: number; height: number } => {
    const rawX = dropPointMm ? dropPointMm.x - width / 2 : 18 + (offsetIndex % 3) * 6;
    const rawY = dropPointMm ? dropPointMm.y - height / 2 : 20 + offsetIndex * 10;
    return clampRectToPage({ x: rawX, y: rawY, width, height }, page, minW, minH);
  };

  let newItem: EditorSchemaItem;
  let newBinding: FieldBinding | null = null;

  if (payload.kind === 'field') {
    const uniqueName = generateUniqueSchemaName(doc, payload.fieldCode);
    const formatKind = inferFormatKind(payload.fieldType);
    if (formatKind === 'image') {
      const rect = resolveRect(36, 36);
      newItem = {
        name: uniqueName,
        type: 'image',
        position: { x: rect.x, y: rect.y },
        width: rect.width,
        height: rect.height,
        content: '',
      };
    } else {
      const rect = resolveRect(formatKind === 'number' ? 38 : 60, 8);
      newItem = {
        name: uniqueName,
        type: 'text',
        position: { x: rect.x, y: rect.y },
        width: rect.width,
        height: rect.height,
        fontSize: 10,
        alignment: formatKind === 'number' ? 'right' : 'left',
        verticalAlignment: 'middle',
        fontColor: '#000000',
        lineHeight: 1.2,
        characterSpacing: 0,
        fontName: resolvedFont,
        content: payload.label || payload.fieldCode,
      };
    }
    newBinding = {
      schemaName: uniqueName,
      sourceType: 'field',
      fieldCode: payload.fieldCode,
      subtableCode: '',
      subtableColumnCode: '',
      systemKey: 'pageOfTotal',
      format: createDefaultFieldFormat(formatKind),
    };
  } else if (payload.kind === 'subtable-column') {
    const isRowNumber = payload.columnCode === SUBTABLE_ROW_NUMBER_COLUMN;
    const uniqueName = generateUniqueSchemaName(
      doc,
      isRowNumber ? `${payload.subtableCode}_No` : `${payload.subtableCode}_${payload.columnCode}`
    );
    const formatKind = isRowNumber ? 'text' : inferFormatKind(payload.fieldType);
    if (formatKind === 'image') {
      const rect = resolveRect(24, 24);
      newItem = {
        name: uniqueName,
        type: 'image',
        position: { x: rect.x, y: rect.y },
        width: rect.width,
        height: rect.height,
        content: '',
      };
    } else {
      const rect = resolveRect(isRowNumber ? 12 : formatKind === 'number' ? 28 : 45, 7);
      newItem = {
        name: uniqueName,
        type: 'text',
        position: { x: rect.x, y: rect.y },
        width: rect.width,
        height: rect.height,
        fontSize: 9.5,
        alignment: isRowNumber ? 'center' : formatKind === 'number' ? 'right' : 'left',
        verticalAlignment: 'middle',
        fontColor: '#000000',
        lineHeight: 1.2,
        characterSpacing: 0,
        fontName: resolvedFont,
        content: isRowNumber ? '1' : payload.label || payload.columnCode,
      };
    }
    newBinding = {
      schemaName: uniqueName,
      sourceType: 'subtable-column',
      fieldCode: '',
      subtableCode: payload.subtableCode,
      subtableColumnCode: payload.columnCode,
      systemKey: 'pageOfTotal',
      format: createDefaultFieldFormat(formatKind),
    };
  } else if (payload.kind === 'system') {
    const meta =
      SYSTEM_BINDING_OPTIONS.find((opt) => opt.key === payload.systemKey) ??
      SYSTEM_BINDING_OPTIONS[0];
    const uniqueName = generateUniqueSchemaName(doc, `sys_${payload.systemKey}`);
    const rect = resolveRect(36, 7);
    newItem = {
      name: uniqueName,
      type: 'text',
      position: { x: rect.x, y: rect.y },
      width: rect.width,
      height: rect.height,
      fontSize: 9,
      alignment: 'right',
      verticalAlignment: 'middle',
      fontColor: '#000000',
      lineHeight: 1.2,
      characterSpacing: 0,
      fontName: resolvedFont,
      content: meta?.sampleText ?? payload.label,
    };
    newBinding = {
      schemaName: uniqueName,
      sourceType: 'system',
      fieldCode: '',
      subtableCode: '',
      subtableColumnCode: '',
      systemKey: (meta?.key ?? 'pageOfTotal') as SystemBindingKey,
      format: createDefaultFieldFormat(meta?.defaultKind ?? 'text'),
    };
  } else {
    switch (payload.primitiveType) {
      case 'text': {
        const uniqueName = generateUniqueSchemaName(doc, 'text');
        const rect = resolveRect(55, 8);
        newItem = {
          name: uniqueName,
          type: 'text',
          position: { x: rect.x, y: rect.y },
          width: rect.width,
          height: rect.height,
          fontSize: 10,
          alignment: 'left',
          verticalAlignment: 'middle',
          fontColor: '#000000',
          lineHeight: 1.2,
          characterSpacing: 0,
          fontName: resolvedFont,
          content: '固定テキスト',
        };
        break;
      }
      case 'image': {
        const uniqueName = generateUniqueSchemaName(doc, 'image');
        const rect = resolveRect(36, 36);
        newItem = {
          name: uniqueName,
          type: 'image',
          position: { x: rect.x, y: rect.y },
          width: rect.width,
          height: rect.height,
          content: '',
        };
        break;
      }
      case 'rectangle': {
        const uniqueName = generateUniqueSchemaName(doc, 'rect');
        const rect = resolveRect(50, 20);
        newItem = {
          name: uniqueName,
          type: 'rectangle',
          position: { x: rect.x, y: rect.y },
          width: rect.width,
          height: rect.height,
          borderWidth: 0.5,
          borderColor: '#000000',
          color: '',
        };
        break;
      }
      case 'line-h': {
        const uniqueName = generateUniqueSchemaName(doc, 'line_h');
        const rect = resolveRect(80, 0.5, 0.3, 0.3);
        newItem = {
          name: uniqueName,
          type: 'line',
          position: { x: rect.x, y: rect.y },
          width: rect.width,
          height: rect.height,
          color: '#000000',
        };
        break;
      }
      case 'line-v': {
        const uniqueName = generateUniqueSchemaName(doc, 'line_v');
        const rect = resolveRect(0.5, 50, 0.3, 0.3);
        newItem = {
          name: uniqueName,
          type: 'line',
          position: { x: rect.x, y: rect.y },
          width: rect.width,
          height: rect.height,
          color: '#000000',
        };
        break;
      }
      case 'ellipse': {
        const uniqueName = generateUniqueSchemaName(doc, 'ellipse');
        const rect = resolveRect(24, 24);
        newItem = {
          name: uniqueName,
          type: 'ellipse',
          position: { x: rect.x, y: rect.y },
          width: rect.width,
          height: rect.height,
          borderWidth: 0.5,
          borderColor: '#000000',
          color: '',
        };
        break;
      }
    }
  }

  let nextDoc = setSchemasForTarget(doc, target, [...currentItems, newItem]);
  if (newBinding) {
    nextDoc = upsertBindingInDocument(nextDoc, newBinding);
  }
  let autoConfiguredSubtable: 'pagination' | 'repeater' | null = null;
  if (payload.kind === 'subtable-column') {
    const isMultiPage =
      totalPages > 1 || doc.schemas.length > 1 || (target.kind === 'page' && target.pageIndex > 0);
    const ensured = ensureSubtableMultiRowConfig(nextDoc, payload.subtableCode, {
      allowPagination: !isMultiPage,
    });
    nextDoc = ensured.document;
    autoConfiguredSubtable = ensured.autoConfigured;
  }
  return { document: nextDoc, createdName: newItem.name, autoConfiguredSubtable };
};

/**
 * サブテーブルの全列を 1 行分の横並び（同一 Y・同一高さ）で一括配置し、複数行展開を自動構成する。
 * 大量列・狭い用紙でも全要素が必ず用紙幅（0 <= x, x + width <= page.widthMm）内に収まるよう調整・折り返しする。
 */
export const addSubtableAllColumnsRow = (params: {
  doc: ReportTemplateDocument;
  target: EditorPageTarget;
  subtableCode: string;
  columns: ReadonlyArray<{ code: string; label: string; type: string }>;
  includeRowNumber?: boolean;
  page: PageMetrics;
  primaryFontName: string;
  totalPages?: number;
}): {
  document: ReportTemplateDocument;
  createdNames: string[];
  autoConfiguredSubtable: 'pagination' | 'repeater' | null;
} => {
  const {
    doc,
    target,
    subtableCode,
    columns,
    includeRowNumber = false,
    page,
    primaryFontName,
    totalPages = 1,
  } = params;
  const colsToPlace: Array<{ code: string; label: string; type: string; isRowNumber: boolean }> = [
    ...(includeRowNumber
      ? [{ code: SUBTABLE_ROW_NUMBER_COLUMN, label: 'No.', type: 'NUMBER', isRowNumber: true }]
      : []),
    ...columns.map((c) => ({ ...c, isRowNumber: false })),
  ];
  if (colsToPlace.length === 0) {
    return { document: doc, createdNames: [], autoConfiguredSubtable: null };
  }

  const resolvedFont = doc.fontName || primaryFontName;
  const rowHeight = Math.min(7, Math.max(3, page.heightMm));
  const minColWidth = 3;

  // 既にサブテーブル列が配置されている場合は重ならないよう Y 座標を下へずらす
  const currentItems = getSchemasForTarget(doc, target);
  const subtableBindingNames = new Set(
    doc.bindings.filter((b) => b.sourceType === 'subtable-column').map((b) => b.schemaName)
  );
  const existingSubtableBottoms = currentItems
    .filter((i) => subtableBindingNames.has(i.name))
    .map((i) => i.position.y + i.height);
  const defaultY = Math.min(100, page.heightMm * 0.35);
  const proposedY =
    existingSubtableBottoms.length > 0 ? Math.max(...existingSubtableBottoms) + 16 : defaultY;
  const startY = roundMm(clamp(proposedY, 10, Math.max(0, page.heightMm - rowHeight)));

  // 用紙幅と列数に応じてマージン・ギャップを段階的に調整
  const colCount = colsToPlace.length;
  let marginX = Math.min(15, roundMm(page.widthMm * 0.08));
  let gapMm = 1;
  if (colCount * 6 + (colCount - 1) * gapMm > page.widthMm - marginX * 2) {
    marginX = Math.min(4, roundMm(page.widthMm * 0.02));
    gapMm = 0.5;
  }
  if (colCount * minColWidth + (colCount - 1) * gapMm > page.widthMm - marginX * 2) {
    marginX = 0;
    gapMm = 0;
  }

  const availWidth = Math.max(minColWidth, page.widthMm - marginX * 2);
  const fitsSingleRow = colCount * minColWidth + (colCount - 1) * gapMm <= availWidth;

  const extraUsed = new Set<string>();
  const appendedItems: EditorSchemaItem[] = [];
  const appendedBindings: FieldBinding[] = [];
  const createdNames: string[] = [];

  // 各列の配置矩形を計算（1行収容時は全列合計が確実に availWidth 内に収まるよう配分、超過時は折り返し）
  const placedRects: Array<{ x: number; y: number; width: number; height: number }> = [];

  if (fitsSingleRow) {
    const usableWidth = availWidth - gapMm * (colCount - 1);
    const weights = colsToPlace.map((col) => {
      if (col.isRowNumber) return 0.45;
      const kind = inferFormatKind(col.type);
      if (kind === 'number' || kind === 'date') return 0.9;
      if (kind === 'image') return 0.8;
      return 1.5;
    });
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    // 最小幅 minColWidth を保証したうえで残余幅をウェイト配分
    const extraPool = Math.max(0, usableWidth - colCount * minColWidth);

    let cursorX = marginX;
    for (let idx = 0; idx < colCount; idx += 1) {
      const isLast = idx === colCount - 1;
      const rawW = isLast
        ? page.widthMm - marginX - cursorX
        : minColWidth + (extraPool * (weights[idx] ?? 1)) / totalWeight;
      const width = roundMm(
        clamp(rawW, minColWidth, Math.max(minColWidth, page.widthMm - cursorX))
      );
      const x = roundMm(clamp(cursorX, 0, Math.max(0, page.widthMm - width)));
      placedRects.push({ x, y: startY, width, height: rowHeight });
      cursorX = roundMm(x + width + gapMm);
    }
  } else {
    // 最小列幅でも1行に収まらない超大量列は安全に複数段へ折り返す
    const colsPerRow = Math.max(1, Math.floor(availWidth / minColWidth));
    const cellW = roundMm(Math.max(minColWidth, availWidth / colsPerRow));
    for (let idx = 0; idx < colCount; idx += 1) {
      const rowBand = Math.floor(idx / colsPerRow);
      const colInBand = idx % colsPerRow;
      const x = roundMm(clamp(marginX + colInBand * cellW, 0, Math.max(0, page.widthMm - cellW)));
      const w = roundMm(Math.min(cellW, Math.max(minColWidth, page.widthMm - x)));
      const y = roundMm(
        clamp(startY + rowBand * (rowHeight + 1), 0, Math.max(0, page.heightMm - rowHeight))
      );
      placedRects.push({ x, y, width: w, height: rowHeight });
    }
  }

  colsToPlace.forEach((col, idx) => {
    const rect = placedRects[idx];
    if (!rect) return;
    const uniqueName = generateUniqueSchemaName(
      doc,
      col.isRowNumber ? `${subtableCode}_No` : `${subtableCode}_${col.code}`,
      extraUsed
    );
    extraUsed.add(uniqueName);
    createdNames.push(uniqueName);

    const formatKind = col.isRowNumber ? 'text' : inferFormatKind(col.type);
    const item: EditorSchemaItem =
      formatKind === 'image'
        ? {
            name: uniqueName,
            type: 'image',
            position: { x: rect.x, y: rect.y },
            width: rect.width,
            height: rect.height,
            content: '',
          }
        : {
            name: uniqueName,
            type: 'text',
            position: { x: rect.x, y: rect.y },
            width: rect.width,
            height: rect.height,
            fontSize: 9.5,
            alignment: col.isRowNumber ? 'center' : formatKind === 'number' ? 'right' : 'left',
            verticalAlignment: 'middle',
            fontColor: '#000000',
            lineHeight: 1.2,
            characterSpacing: 0,
            fontName: resolvedFont,
            content: col.isRowNumber ? '1' : col.label || col.code,
          };

    appendedItems.push(item);
    appendedBindings.push({
      schemaName: uniqueName,
      sourceType: 'subtable-column',
      fieldCode: '',
      subtableCode,
      subtableColumnCode: col.code,
      systemKey: 'pageOfTotal',
      format: createDefaultFieldFormat(formatKind),
    });
  });

  let nextDoc = setSchemasForTarget(doc, target, [...currentItems, ...appendedItems]);
  nextDoc = {
    ...nextDoc,
    bindings: [...nextDoc.bindings, ...appendedBindings],
  };
  const isMultiPage =
    totalPages > 1 || doc.schemas.length > 1 || (target.kind === 'page' && target.pageIndex > 0);
  const ensured = ensureSubtableMultiRowConfig(nextDoc, subtableCode, {
    allowPagination: !isMultiPage,
  });
  return {
    document: ensured.document,
    createdNames,
    autoConfiguredSubtable: ensured.autoConfigured,
  };
};

/**
 * PDF から検出した AcroForm フィールド群をキャンバスへ配置する。
 */
export const addItemsFromAcroFormFields = (params: {
  doc: ReportTemplateDocument;
  acroFields: readonly PdfAcroFormField[];
  primaryFontName: string;
}): { document: ReportTemplateDocument; createdNames: string[] } => {
  const { doc, acroFields, primaryFontName } = params;
  if (acroFields.length === 0) {
    return { document: doc, createdNames: [] };
  }

  const resolvedFont = doc.fontName || primaryFontName;
  const nextPages = (doc.schemas.length > 0 ? doc.schemas : [[]]).map((p) => [...p]);
  const extraUsed = new Set<string>();
  const createdNames: string[] = [];

  for (const field of acroFields) {
    const pageIdx = Math.max(0, field.pageIndex);
    while (nextPages.length <= pageIdx) {
      nextPages.push([]);
    }

    const uniqueName = generateUniqueSchemaName(doc, field.name || 'form_field', extraUsed);
    extraUsed.add(uniqueName);
    createdNames.push(uniqueName);

    const estimatedFontSize = roundMm(clamp(field.heightMm * 1.8, 7, 16));
    const item: EditorSchemaItem = {
      name: uniqueName,
      type: 'text',
      position: { x: roundMm(field.xMm), y: roundMm(field.yMm) },
      width: roundMm(Math.max(4, field.widthMm)),
      height: roundMm(Math.max(3, field.heightMm)),
      fontSize: estimatedFontSize,
      alignment: 'left',
      verticalAlignment: 'middle',
      fontColor: '#000000',
      lineHeight: 1.2,
      characterSpacing: 0,
      fontName: resolvedFont,
      content: field.name || uniqueName,
    };
    nextPages[pageIdx]?.push(item);
  }

  return {
    document: { ...doc, schemas: nextPages },
    createdNames,
  };
};

/**
 * テスト PDF プレビュー用に kintone フィールド定義とテンプレートの改ページ／リピーター設定から
 * 自然なサンプルレコードと関連レコード行マップを生成する（改ページ対象は続紙確認ができる行数を自動生成）。
 */
export const buildSamplePreviewData = (
  fields: readonly KintoneFieldSummary[],
  doc?: ReportTemplateDocument
): { record: kintoneAPI.RecordData; externalTableRows: ExternalTableRowsMap } => {
  const makeSampleField = (
    field: { code: string; label: string; type: string },
    rowIndex?: number
  ): kintoneAPI.field.OneOf => {
    const suffix = rowIndex !== undefined ? `${rowIndex + 1}` : '';
    switch (field.type) {
      case 'NUMBER':
      case 'CALC':
        return {
          type: 'NUMBER',
          value: rowIndex !== undefined ? String((rowIndex + 1) * 12000) : '128000',
        };
      case 'DATE':
        return { type: 'DATE', value: '2026-12-12' };
      case 'DATETIME':
      case 'CREATED_TIME':
      case 'UPDATED_TIME':
        return { type: 'DATETIME', value: '2026-12-12T09:30:00Z' };
      case 'TIME':
        return { type: 'TIME', value: '09:30' };
      case 'CHECK_BOX':
      case 'MULTI_SELECT':
        return { type: 'CHECK_BOX', value: ['項目A', '項目B'] };
      case 'USER_SELECT':
        return { type: 'USER_SELECT', value: [{ code: 'yamada', name: '山田 太郎' }] };
      case 'ORGANIZATION_SELECT':
        return { type: 'ORGANIZATION_SELECT', value: [{ code: 'sales', name: '営業部' }] };
      case 'GROUP_SELECT':
        return { type: 'GROUP_SELECT', value: [{ code: 'admin', name: '管理者グループ' }] };
      case 'CREATOR':
        return { type: 'CREATOR', value: { code: 'yamada', name: '山田 太郎' } };
      case 'MODIFIER':
        return { type: 'MODIFIER', value: { code: 'suzuki', name: '鈴木 花子' } };
      case 'FILE':
        return { type: 'FILE', value: [] };
      default:
        return {
          type: 'SINGLE_LINE_TEXT',
          value: `${field.label || field.code}${suffix ? ` ${suffix}` : '（サンプル）'}`,
        };
    }
  };

  const resolveSampleRowCount = (tableCode: string): number => {
    if (doc?.subtablePagination.enabled && doc.subtablePagination.subtableCode === tableCode) {
      return Math.min(Math.max(5, doc.subtablePagination.rowsPerFirstPage + 2), 30);
    }
    const repeater = doc?.subtableRepeaters?.find((r) => r.subtableCode === tableCode);
    if (repeater) {
      return Math.min(Math.max(3, repeater.maxRows), 10);
    }
    return 3;
  };

  const record: kintoneAPI.RecordData = {
    $id: { type: '__ID__', value: '1001' },
  };
  const externalTableRows: ExternalTableRowsMap = {};

  for (const field of fields) {
    if (field.type === 'SUBTABLE') {
      const cols = field.subtableColumns ?? [];
      const rowCount = resolveSampleRowCount(field.code);
      const rows = Array.from({ length: rowCount }, (_, rowIndex) => {
        const rowValue: Record<string, kintoneAPI.field.OneOf> = {};
        for (const col of cols) {
          rowValue[col.code] = makeSampleField(col, rowIndex);
        }
        return { id: String(rowIndex + 1), value: rowValue };
      });
      record[field.code] = {
        type: 'SUBTABLE',
        value: rows,
      } as kintoneAPI.field.Subtable;
    } else if (field.type === 'REFERENCE_TABLE') {
      const cols = field.subtableColumns ?? [];
      const rowCount = resolveSampleRowCount(field.code);
      externalTableRows[field.code] = Array.from({ length: rowCount }, (_, rowIndex) => {
        const rowValue: SubtableRow = {};
        for (const col of cols) {
          rowValue[col.code] = makeSampleField(col, rowIndex);
        }
        return rowValue;
      });
    } else {
      record[field.code] = makeSampleField(field);
    }
  }

  return { record, externalTableRows };
};

export const buildSampleRecordForPreview = (
  fields: readonly KintoneFieldSummary[],
  doc?: ReportTemplateDocument
): kintoneAPI.RecordData => buildSamplePreviewData(fields, doc).record;
