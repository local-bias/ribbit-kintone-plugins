import type { ReportTemplateDocument } from '@/schema/report-template';

export type EditorSchemaItem = ReportTemplateDocument['schemas'][number][number];

export type EditorPageTarget = { kind: 'page'; pageIndex: number } | { kind: 'continuation' };

export type PageMetrics = {
  widthMm: number;
  heightMm: number;
};

export type RectMm = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export type SnapGuide = {
  orientation: 'vertical' | 'horizontal';
  positionMm: number;
};

export type AlignmentAction =
  | 'left'
  | 'centerX'
  | 'right'
  | 'top'
  | 'centerY'
  | 'bottom'
  | 'distributeH'
  | 'distributeV'
  | 'sameWidth'
  | 'sameHeight';

export type SubtableGhostRect = {
  key: string;
  sourceSchemaName: string;
  rowIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  overflowsPage: boolean;
};

export type PaperPresetId =
  | 'a4-portrait'
  | 'a4-landscape'
  | 'b5-portrait'
  | 'a3-portrait'
  | 'custom';

export type PaperPreset = {
  id: Exclude<PaperPresetId, 'custom'>;
  label: string;
  widthMm: number;
  heightMm: number;
};

export const PAPER_PRESETS: readonly PaperPreset[] = [
  { id: 'a4-portrait', label: 'A4 縦 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  { id: 'a4-landscape', label: 'A4 横 (297 × 210 mm)', widthMm: 297, heightMm: 210 },
  { id: 'b5-portrait', label: 'B5 縦 (182 × 257 mm)', widthMm: 182, heightMm: 257 },
  { id: 'a3-portrait', label: 'A3 縦 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
];

/** ドラッグ＆ドロップで左パレットからキャンバスへ渡すペイロード */
export type PaletteDragPayload =
  | { kind: 'field'; fieldCode: string; label: string; fieldType: string }
  | {
      kind: 'subtable-column';
      subtableCode: string;
      columnCode: string;
      label: string;
      fieldType: string;
    }
  | { kind: 'system'; systemKey: string; label: string }
  | {
      kind: 'primitive';
      primitiveType: 'text' | 'image' | 'rectangle' | 'line-h' | 'line-v' | 'ellipse';
    };

export const PALETTE_DRAG_MIME = 'application/x-kintone-pdf-mapping-item';
