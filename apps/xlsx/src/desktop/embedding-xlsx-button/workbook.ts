import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  type CellStyle,
  type Range,
  type RowInfo,
  utils,
  type WorkBook,
  type WorkSheet,
} from 'xlsx-js-style';
import {
  allocateUniqueSheetName,
  groupRecordsForSheets,
  isSplittableFieldProperty,
  sanitizeSheetName,
} from '@/lib/sheet-split';
import type { PluginCondition } from '@/schema/plugin-config';

export type ViewList = Record<string, kintoneAPI.view.Response>;
type DateCell = { __isDate: true; serial: number; format: string };
type CellValue = string | number | DateCell;

/* ---- スタイル定義 -------------------------------------------------------- */

const BORDER: CellStyle['border'] = {
  top: { style: 'thin', color: { rgb: 'D0D0D0' } },
  bottom: { style: 'thin', color: { rgb: 'D0D0D0' } },
  left: { style: 'thin', color: { rgb: 'D0D0D0' } },
  right: { style: 'thin', color: { rgb: 'D0D0D0' } },
};

const HEADER_STYLE: CellStyle = {
  font: { name: 'Yu Gothic', sz: 11, bold: true },
  fill: { fgColor: { rgb: 'FAFAFA' }, patternType: 'solid' },
  alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
  border: BORDER,
};

const DATA_STYLE: CellStyle = {
  font: { name: 'Yu Gothic', sz: 11 },
  alignment: { vertical: 'top', wrapText: true },
  border: BORDER,
};

/* ---- Excelシリアル日付変換 ------------------------------------------------ */

/** Date を Excel 日付シリアル値に変換します (1900 うるう年バグ込み) */
function toExcelSerial(date: Date): number {
  const epoch = Date.UTC(1899, 11, 30);
  return (date.getTime() - epoch) / 86400000;
}

/** UTC の Date をローカルタイムゾーンに補正した Excel シリアル値に変換します */
function toLocalExcelSerial(utcDate: Date): number {
  const localDate = new Date(utcDate.getTime() - utcDate.getTimezoneOffset() * 60000);
  return toExcelSerial(localDate);
}

/** UTC の ISO 文字列をローカルタイムゾーンの日時文字列 (yyyy/MM/dd HH:mm:ss) に変換します */
function formatLocalDatetime(isoString: string): string {
  const d = new Date(isoString);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}/${mo}/${day} ${h}:${mi}:${s}`;
}

/* ---- ワークシート・ワークブック構築 ---------------------------------------- */

export type BuildWorkbookParams = {
  records: kintoneAPI.RecordData[];
  views: ViewList;
  properties: kintoneAPI.FieldProperties;
  layout: kintoneAPI.Layout;
  viewId: string;
  appName: string;
  appId: string | number;
  condition: PluginCondition;
  now?: Date;
};

export type BuildWorkbookResult = {
  workbook: WorkBook;
  sheetNames: string[];
};

const findFieldProperty = (
  properties: kintoneAPI.FieldProperties,
  fieldCode: string
): kintoneAPI.FieldProperty | undefined => {
  return properties[fieldCode] ?? Object.values(properties).find((p) => p.code === fieldCode);
};

/**
 * kintone レコード配列から Excel ワークブックを構築します。
 * シート自動分割が有効かつ有効な分割キーフィールドが設定されている場合、
 * フィールド値ごとに複数シートへ分割して出力します。
 */
export function buildWorkbook(params: BuildWorkbookParams): BuildWorkbookResult {
  const { records, views, properties, layout, viewId, appName, appId, condition, now } = params;
  const fields = getFields(views, properties, viewId, condition);
  const workbook = utils.book_new();

  const splitFieldCode = (condition.sheetSplitFieldCode ?? '').trim();
  const splitFieldProperty = splitFieldCode
    ? findFieldProperty(properties, splitFieldCode)
    : undefined;
  const shouldSplit =
    condition.sheetSplitEnabled &&
    splitFieldProperty !== undefined &&
    isSplittableFieldProperty(splitFieldProperty) &&
    (records.length > 0 || condition.sheetSplitIncludeAllSheet);

  if (!shouldSplit || !splitFieldProperty) {
    const sheet = buildWorksheet({ records, fields, layout, condition });
    const sheetName = buildSheetName(condition.sheetName || '{appName}', appName, appId, now);
    utils.book_append_sheet(workbook, sheet, sheetName);
    return { workbook, sheetNames: [sheetName] };
  }

  const usedSheetNames = new Set<string>();
  const sheetNames: string[] = [];

  if (condition.sheetSplitIncludeAllSheet) {
    const allSheet = buildWorksheet({ records, fields, layout, condition });
    const rawAllSheetName = buildFileName(condition.sheetName || '{appName}', appName, appId, now);
    const allSheetName = allocateUniqueSheetName(rawAllSheetName, usedSheetNames, 'Sheet1');
    utils.book_append_sheet(workbook, allSheet, allSheetName);
    sheetNames.push(allSheetName);
  }

  const groups = groupRecordsForSheets(records, {
    fieldCode: splitFieldProperty.code,
    property: splitFieldProperty,
    dateUnit: condition.sheetSplitDateUnit,
    multiValueMode: condition.sheetSplitMultiValueMode,
    sortOrder: condition.sheetSplitSortOrder,
    emptyLabel: condition.sheetSplitEmptyLabel,
  });

  for (const group of groups) {
    const sheet = buildWorksheet({ records: group.records, fields, layout, condition });
    const sheetName = allocateUniqueSheetName(group.label, usedSheetNames);
    utils.book_append_sheet(workbook, sheet, sheetName);
    sheetNames.push(sheetName);
  }

  return { workbook, sheetNames };
}

/**
 * 指定レコード配列から単一の WorkSheet を構築します。
 */
export function buildWorksheet(params: {
  records: kintoneAPI.RecordData[];
  fields: kintoneAPI.FieldProperty[];
  layout: kintoneAPI.Layout;
  condition: PluginCondition;
}): WorkSheet {
  const { records, fields, layout, condition } = params;
  const merges: Range[] = [];
  const sheet: WorkSheet = utils.aoa_to_sheet([[]]);

  const includesSubtable = fields.some((field) => field.type === 'SUBTABLE');

  let row = 0;
  let col = 0;
  const tableFields: kintoneAPI.property.Subtable[] = [];
  const subtableFieldCodesCache = new Map<string, string[]>();

  const getCachedSubtableFieldCodes = (subtableField: kintoneAPI.property.Subtable): string[] => {
    const cached = subtableFieldCodesCache.get(subtableField.code);
    if (cached) {
      return cached;
    }
    const orderedKeys = getSubtableFieldCodesFromLayout(layout, subtableField.code);
    const codes = orderedKeys.length > 0 ? orderedKeys : Object.keys(subtableField.fields);
    subtableFieldCodesCache.set(subtableField.code, codes);
    return codes;
  };

  // 列幅の自動調整用: 各列の最大文字数を記録
  const colWidths: number[] = [];

  const trackWidth = (colIndex: number, value: CellValue) => {
    const len =
      typeof value === 'object' && '__isDate' in value
        ? 12 // 日付表示の目安幅
        : String(value).length;
    if (!colWidths[colIndex] || colWidths[colIndex] < len) {
      colWidths[colIndex] = len;
    }
  };

  // ヘッダー行を作成します
  for (const field of fields) {
    setCell(sheet, row, col, field.label);
    trackWidth(col, field.label);

    if (field.type === 'SUBTABLE') {
      const subtableField = field as kintoneAPI.property.Subtable;
      tableFields.push(subtableField);

      const subtableFieldCodes = getCachedSubtableFieldCodes(subtableField);

      subtableFieldCodes.forEach((key, j) => {
        const subField = subtableField.fields[key];
        const label = subField?.label ?? key;
        setCell(sheet, row + 1, col + j, label);
        trackWidth(col + j, label);
      });

      if (subtableFieldCodes.length > 0) {
        merges.push({
          s: { r: row, c: col },
          e: { r: row, c: col + subtableFieldCodes.length - 1 },
        });
      }

      col += subtableFieldCodes.length;
    } else {
      if (includesSubtable) {
        merges.push({
          s: { r: row, c: col },
          e: { r: row + 1, c: col },
        });
      }
      col++;
    }
  }

  const headerRowCount = includesSubtable ? 2 : 1;
  row = headerRowCount;
  const maxCol = col;

  // データ行を作成します
  for (const record of records) {
    col = 0;

    let rowCount = 1;
    for (const tf of tableFields) {
      const subtable = record[tf.code] as kintoneAPI.field.Subtable | undefined;
      const len = subtable?.value.length ?? 0;
      if (rowCount < len) rowCount = len;
    }

    for (const field of fields) {
      const targetField = record[field.code];
      if (!targetField) {
        col +=
          field.type === 'SUBTABLE'
            ? getCachedSubtableFieldCodes(field as kintoneAPI.property.Subtable).length
            : 1;
        continue;
      }

      if (targetField.type === 'SUBTABLE') {
        const subValue = targetField as unknown as kintoneAPI.field.Subtable;
        const subtableFieldCodes = getCachedSubtableFieldCodes(
          field as kintoneAPI.property.Subtable
        );

        subValue.value.forEach((tableRow, j) => {
          subtableFieldCodes.forEach((key, k) => {
            const subField = tableRow.value[key];
            const value = subField ? getFieldValue(subField, condition.dateAsExcel) : '';
            setCell(sheet, row + j, col + k, value);
            trackWidth(col + k, value);
          });
        });

        col += subtableFieldCodes.length;
      } else {
        const value = getFieldValue(targetField, condition.dateAsExcel);
        setCell(sheet, row, col, value);
        trackWidth(col, value);

        if (includesSubtable && condition.union) {
          merges.push({
            s: { r: row, c: col },
            e: { r: row + rowCount - 1, c: col },
          });
        }
        col++;
      }
    }

    row += rowCount;
  }

  sheet['!ref'] = utils.encode_range({ s: { c: 0, r: 0 }, e: { c: maxCol, r: row } });
  sheet['!merges'] = merges;
  sheet['!cols'] = colWidths.map((w) => ({ wch: Math.min(60, Math.max(8, w + 2)) }));

  // スタイルの適用 (游ゴシック・ヘッダー背景色・ボーダー)
  applyStyles(sheet, row, maxCol, headerRowCount);

  // ヘッダー行の固定 (Freeze Panes)
  (sheet as Record<string, unknown>)['!views'] = [
    {
      state: 'frozen',
      xSplit: 0,
      ySplit: headerRowCount,
      topLeftCell: utils.encode_cell({ r: headerRowCount, c: 0 }),
    },
  ];

  return sheet;
}

/* ---- スタイル適用 --------------------------------------------------------- */

/**
 * シート全体に游ゴシックフォント・ヘッダースタイル・ボーダーを適用します
 */
function applyStyles(sheet: WorkSheet, lastRow: number, lastCol: number, headerRows: number): void {
  for (let r = 0; r < lastRow; r++) {
    for (let c = 0; c < lastCol; c++) {
      const addr = utils.encode_cell({ r, c });
      if (sheet[addr]) {
        // セルごとにスタイルを複製して割り当てます。
        // xlsx-js-style はシリアライズ時にセルの `z` (日付フォーマット) を
        // `cell.s.numFmt` へ書き込むため、共有オブジェクトを使い回すと
        // 日付セルのフォーマットが数値・計算フィールドのセルにまで伝播してしまいます。
        sheet[addr].s = { ...(r < headerRows ? HEADER_STYLE : DATA_STYLE) };
      }
    }
  }

  // 行の高さ: ヘッダー行は少し高めに設定
  const rows: RowInfo[] = Array.from({ length: lastRow }, (_, r) =>
    r < headerRows ? { hpx: 28 } : { hpx: 18 }
  );
  sheet['!rows'] = rows;
}

/* ---- ファイル名・シート名 -------------------------------------------------- */

/**
 * テンプレート変数を展開します
 * 使用可能な変数: {appName}, {date}, {time}, {appId}
 */
export function buildFileName(
  template: string,
  appName: string,
  appId: string | number,
  now = new Date()
): string {
  const date = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const time = `${hh}-${mm}`;

  return template
    .replace(/\{appName\}/g, appName)
    .replace(/\{date\}/g, date)
    .replace(/\{time\}/g, time)
    .replace(/\{appId\}/g, String(appId));
}

/**
 * シート名テンプレートから実際のシート名を生成します
 * Excel のシート名制限: 31文字以内, \/:*?[] 使用不可
 */
export function buildSheetName(
  template: string,
  appName: string,
  appId: string | number,
  now = new Date()
): string {
  const raw = buildFileName(template, appName, appId, now);
  return sanitizeSheetName(raw, 'Sheet1');
}

/* ---- フィールド一覧取得 --------------------------------------------------- */

/**
 * フォームレイアウトから指定したサブテーブルのフィールドコードを表示順で返します。
 * グループ内にサブテーブルが配置されている場合も考慮します。
 */
function getSubtableFieldCodesFromLayout(
  layout: kintoneAPI.Layout,
  subtableCode: string
): string[] {
  for (const section of layout) {
    if (section.type === 'SUBTABLE' && section.code === subtableCode) {
      return section.fields.map((f: { code: string }) => f.code);
    }
    if (section.type === 'GROUP') {
      for (const item of section.layout) {
        const asSubtable = item as unknown as {
          type: string;
          code: string;
          fields: Array<{ code: string }>;
        };
        if (asSubtable.type === 'SUBTABLE' && asSubtable.code === subtableCode) {
          return asSubtable.fields.map((f) => f.code);
        }
      }
    }
  }
  return [];
}

/**
 * 出力するフィールド情報を返却します
 *
 * 優先度:
 * 1. `allFields` が `true` の場合、全フィールド
 * 2. `targetFieldsEnabled` が `true` の場合、`targetFields` で指定されたフィールドのみ
 * 3. それ以外は、現在表示中の一覧のフィールド
 */
export const getFields = (
  views: ViewList,
  properties: kintoneAPI.FieldProperties,
  viewId: string,
  condition: PluginCondition
): kintoneAPI.FieldProperty[] => {
  if (!condition.allFields && condition.targetFieldsEnabled && condition.targetFields.length > 0) {
    return condition.targetFields
      .map(({ fieldCode }) => Object.values(properties).find((p) => p.code === fieldCode))
      .filter(Boolean) as kintoneAPI.FieldProperty[];
  }

  if (condition.allFields) {
    return Object.values(properties);
  }

  const foundView = Object.values(views).find((view) => viewId === view.id);

  if (foundView?.type !== 'LIST') {
    return Object.values(properties);
  }

  return foundView.fields
    .map<kintoneAPI.FieldProperty | undefined>((field) =>
      Object.values(properties).find((property) => property.code === field)
    )
    .filter(Boolean) as kintoneAPI.FieldProperty[];
};

/* ---- セル書き込み --------------------------------------------------------- */

/**
 * Excelシートの特定セルに値をセットします
 * 数値 → 数値型, 日付 → 日付シリアル値+フォーマット, それ以外 → 文字列型
 */
function setCell(sheet: WorkSheet, row: number, col: number, value: CellValue) {
  const coordinate = utils.encode_cell({ r: row, c: col });

  if (typeof value === 'object' && '__isDate' in value) {
    sheet[coordinate] = { t: 'n', v: value.serial, z: value.format };
  } else if (typeof value === 'number') {
    sheet[coordinate] = { t: 'n', v: value };
  } else {
    sheet[coordinate] = { t: 's', v: value };
  }
}

/* ---- フィールド値変換 ----------------------------------------------------- */

const getFieldValue = (field: kintoneAPI.Field, dateAsExcel = false): CellValue => {
  switch (field.type) {
    case 'CREATOR':
    case 'MODIFIER':
      return `${field.value.name}(${field.value.code})`;

    case 'CHECK_BOX':
    case 'MULTI_SELECT':
    case 'CATEGORY':
      return field.value.join('\n');

    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
    case 'STATUS_ASSIGNEE':
      return field.value.map((value) => value.name).join('\n');

    case 'FILE':
      return field.value.map((value) => value.name).join('\n');

    case 'SUBTABLE':
      return '';

    case 'NUMBER':
    case 'CALC': {
      const num = Number(field.value);
      return Number.isNaN(num) ? (field.value ?? '') : num;
    }

    case 'DATE':
      if (dateAsExcel && field.value) {
        return {
          __isDate: true,
          serial: toExcelSerial(new Date(`${field.value}T00:00:00Z`)),
          format: 'yyyy/mm/dd',
        };
      }
      return field.value || '';

    case 'DATETIME':
    case 'CREATED_TIME':
    case 'UPDATED_TIME':
      if (dateAsExcel && field.value) {
        return {
          __isDate: true,
          serial: toLocalExcelSerial(new Date(field.value)),
          format: 'yyyy/mm/dd\\ hh:mm:ss',
        };
      }
      return field.value ? formatLocalDatetime(field.value) : '';

    case 'TIME':
      if (dateAsExcel && field.value) {
        const [h = 0, m = 0] = field.value.split(':').map(Number);
        return { __isDate: true, serial: (h * 60 + m) / 1440, format: 'hh:mm' };
      }
      return field.value || '';

    default:
      return (field as { value?: string }).value || '';
  }
};
