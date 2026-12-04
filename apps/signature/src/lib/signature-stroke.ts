import type { BackgroundMode, ImageFormat } from '@/schema/image';

export type SignaturePoint = {
  /** 正規化せずキャンバス CSS 座標系（幅・高さに対して相対比 0..1 ではなく論理座標）または論理座標 */
  x: number;
  y: number;
};

/**
 * キャンバス幅・高さに対する比率（0.0〜1.0）で保持する正規化座標。
 * インライン表示と拡大モーダル、リサイズ時にも同一の筆跡を正確に再現できる。
 */
export type NormalizedPoint = {
  nx: number;
  ny: number;
};

export type SignatureStroke = {
  points: NormalizedPoint[];
  color: string;
  /** 基準高さ（220px）におけるペン太さ（px） */
  width: number;
};

export const PEN_COLOR_PRESETS = [
  { id: 'black', value: '#111827', i18nKey: 'desktop.pad.colorBlack' },
  { id: 'navy', value: '#1d4ed8', i18nKey: 'desktop.pad.colorNavy' },
  { id: 'red', value: '#dc2626', i18nKey: 'desktop.pad.colorRed' },
] as const;

export const PEN_WIDTH_PRESETS = [
  { id: 'thin', value: 2, i18nKey: 'desktop.pad.widthThin' },
  { id: 'medium', value: 3.5, i18nKey: 'desktop.pad.widthMedium' },
  { id: 'thick', value: 6, i18nKey: 'desktop.pad.widthThick' },
] as const;

const REFERENCE_HEIGHT = 220;

export const clampNormalized = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
};

export const toNormalizedPoint = (
  x: number,
  y: number,
  width: number,
  height: number
): NormalizedPoint => {
  if (width <= 0 || height <= 0) {
    return { nx: 0, ny: 0 };
  }
  return {
    nx: clampNormalized(x / width),
    ny: clampNormalized(y / height),
  };
};

export const denormalizePoint = (
  point: NormalizedPoint,
  width: number,
  height: number
): SignaturePoint => ({
  x: point.nx * width,
  y: point.ny * height,
});

/**
 * 1 本のストロークを二次ベジェ曲線補間で滑らかに描画する。
 */
export const drawStroke = (
  ctx: CanvasRenderingContext2D,
  stroke: SignatureStroke,
  width: number,
  height: number
): void => {
  if (stroke.points.length === 0 || width <= 0 || height <= 0) {
    return;
  }

  const scaleFactor = height / REFERENCE_HEIGHT;
  const lineWidth = Math.max(1, stroke.width * scaleFactor);

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const firstPoint = stroke.points[0];
  if (!firstPoint) {
    ctx.restore();
    return;
  }
  const first = denormalizePoint(firstPoint, width, height);

  if (stroke.points.length === 1) {
    ctx.beginPath();
    ctx.arc(first.x, first.y, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(first.x, first.y);

  if (stroke.points.length === 2) {
    const secondPoint = stroke.points[1];
    if (secondPoint) {
      const second = denormalizePoint(secondPoint, width, height);
      ctx.lineTo(second.x, second.y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  for (let i = 1; i < stroke.points.length - 1; i += 1) {
    const currentPoint = stroke.points[i];
    const nextPoint = stroke.points[i + 1];
    if (!currentPoint || !nextPoint) {
      continue;
    }
    const current = denormalizePoint(currentPoint, width, height);
    const next = denormalizePoint(nextPoint, width, height);
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    ctx.quadraticCurveTo(current.x, current.y, midX, midY);
  }

  const lastPoint = stroke.points[stroke.points.length - 1];
  if (lastPoint) {
    const last = denormalizePoint(lastPoint, width, height);
    ctx.lineTo(last.x, last.y);
  }
  ctx.stroke();
  ctx.restore();
};

/**
 * 全ストロークを Canvas 2D コンテキストへ描画する。
 */
export const renderStrokesToContext = (
  ctx: CanvasRenderingContext2D,
  strokes: readonly SignatureStroke[],
  width: number,
  height: number,
  options: {
    backgroundMode: BackgroundMode;
    forceOpaqueBackground?: boolean;
  }
): void => {
  ctx.clearRect(0, 0, width, height);

  if (options.forceOpaqueBackground || options.backgroundMode === 'white') {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  for (const stroke of strokes) {
    drawStroke(ctx, stroke, width, height);
  }
};

/**
 * 出力画像用のオフスクリーン Canvas を生成して高解像度で描画する。
 */
export const createExportCanvas = (params: {
  strokes: readonly SignatureStroke[];
  cssWidth: number;
  cssHeight: number;
  backgroundMode: BackgroundMode;
  imageFormat: ImageFormat;
  exportScale?: number;
}): HTMLCanvasElement => {
  const scale = params.exportScale ?? 2;
  const safeCssWidth = Math.max(240, Math.round(params.cssWidth));
  const safeCssHeight = Math.max(120, Math.round(params.cssHeight));
  const maxDimension = 2048;

  const rawWidth = Math.round(safeCssWidth * scale);
  const rawHeight = Math.round(safeCssHeight * scale);
  const clampRatio = Math.min(1, maxDimension / Math.max(rawWidth, rawHeight));

  const outputWidth = Math.max(1, Math.round(rawWidth * clampRatio));
  const outputHeight = Math.max(1, Math.round(rawHeight * clampRatio));

  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = outputHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire Canvas 2D rendering context');
  }

  renderStrokesToContext(ctx, params.strokes, outputWidth, outputHeight, {
    backgroundMode: params.backgroundMode,
    forceOpaqueBackground: params.imageFormat === 'jpeg',
  });

  return canvas;
};

const MAX_FILE_NAME_PREFIX_LENGTH = 64;

/**
 * ファイル名接頭辞をサニタイズし、日時付きファイル名を生成する。
 */
export const buildSignatureFileName = (
  prefix: string,
  extension: string,
  date: Date = new Date()
): string => {
  const withoutControls = Array.from(prefix.trim())
    .map((ch) => (ch.charCodeAt(0) < 32 ? '_' : ch))
    .join('');

  const sanitizedPrefix = withoutControls
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+/, '')
    .replace(/_+$/g, '')
    .slice(0, MAX_FILE_NAME_PREFIX_LENGTH)
    .replace(/_+$/g, '');

  const base = sanitizedPrefix || 'signature';
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    date.getFullYear(),
    pad2(date.getMonth() + 1),
    pad2(date.getDate()),
    '_',
    pad2(date.getHours()),
    pad2(date.getMinutes()),
    pad2(date.getSeconds()),
  ].join('');

  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
  return `${base}_${stamp}.${safeExt}`;
};

/**
 * バイト数を人間が読みやすい形式（B / KB / MB）にフォーマットする。
 */
export const formatByteSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};
