import type { FieldBinding, SubtablePagination, SubtableRepeater } from '@/schema/report-template';
import type {
  AlignmentAction,
  EditorSchemaItem,
  PageMetrics,
  RectMm,
  ResizeHandle,
  SnapGuide,
  SubtableGhostRect,
} from './types';

/** 96dpi 基準の 1mm あたりピクセル数 */
export const PX_PER_MM = 96 / 25.4;

/** 1pt あたり mm 数 */
export const MM_PER_PT = 25.4 / 72;

export const roundMm = (value: number): number => Math.round(value * 10) / 10;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const mmToPx = (mm: number, zoom: number): number => mm * PX_PER_MM * zoom;

export const pxToMm = (px: number, zoom: number): number => px / (PX_PER_MM * zoom);

export const getMinDimensionsMm = (itemType: string): { minWidth: number; minHeight: number } => {
  if (itemType === 'line') {
    return { minWidth: 0.3, minHeight: 0.3 };
  }
  return { minWidth: 3, minHeight: 2.5 };
};

export const clampRectToPage = (
  rect: RectMm,
  page: PageMetrics,
  minWidth = 3,
  minHeight = 2.5
): RectMm => {
  const width = roundMm(clamp(rect.width, minWidth, Math.max(minWidth, page.widthMm)));
  const height = roundMm(clamp(rect.height, minHeight, Math.max(minHeight, page.heightMm)));
  const x = roundMm(clamp(rect.x, 0, Math.max(0, page.widthMm - width)));
  const y = roundMm(clamp(rect.y, 0, Math.max(0, page.heightMm - height)));
  return { x, y, width, height };
};

export const snapToGridValue = (value: number, gridMm: number): number => {
  if (gridMm <= 0) return roundMm(value);
  return roundMm(Math.round(value / gridMm) * gridMm);
};

/**
 * 要素移動時のスナップ（他要素の端/中央・ページ中央のスマートガイド優先、次にグリッドスナップ）を計算する。
 */
export const snapMovingRect = (params: {
  rect: RectMm;
  otherRects: readonly RectMm[];
  page: PageMetrics;
  gridMm: number;
  snapToGrid: boolean;
  snapToGuides: boolean;
  thresholdMm?: number;
}): { x: number; y: number; guides: SnapGuide[] } => {
  const { rect, otherRects, page, gridMm, snapToGrid, snapToGuides, thresholdMm = 1.5 } = params;

  let nextX = clamp(rect.x, 0, Math.max(0, page.widthMm - rect.width));
  let nextY = clamp(rect.y, 0, Math.max(0, page.heightMm - rect.height));
  const guides: SnapGuide[] = [];

  let snappedX = false;
  let snappedY = false;

  if (snapToGuides) {
    const xTargets: number[] = [page.widthMm / 2];
    const yTargets: number[] = [page.heightMm / 2];

    for (const other of otherRects) {
      xTargets.push(other.x, other.x + other.width / 2, other.x + other.width);
      yTargets.push(other.y, other.y + other.height / 2, other.y + other.height);
    }

    // X 軸候補: 左端・中央・右端
    const xOffsets = [0, rect.width / 2, rect.width];
    let bestXDist = thresholdMm + 0.001;
    let bestXSnap: { value: number; guidePos: number } | null = null;
    for (const target of xTargets) {
      for (const offset of xOffsets) {
        const candidate = nextX + offset;
        const dist = Math.abs(candidate - target);
        if (dist < bestXDist) {
          bestXDist = dist;
          bestXSnap = { value: target - offset, guidePos: target };
        }
      }
    }
    if (bestXSnap) {
      nextX = clamp(bestXSnap.value, 0, Math.max(0, page.widthMm - rect.width));
      guides.push({ orientation: 'vertical', positionMm: roundMm(bestXSnap.guidePos) });
      snappedX = true;
    }

    // Y 軸候補: 上端・中央・下端
    const yOffsets = [0, rect.height / 2, rect.height];
    let bestYDist = thresholdMm + 0.001;
    let bestYSnap: { value: number; guidePos: number } | null = null;
    for (const target of yTargets) {
      for (const offset of yOffsets) {
        const candidate = nextY + offset;
        const dist = Math.abs(candidate - target);
        if (dist < bestYDist) {
          bestYDist = dist;
          bestYSnap = { value: target - offset, guidePos: target };
        }
      }
    }
    if (bestYSnap) {
      nextY = clamp(bestYSnap.value, 0, Math.max(0, page.heightMm - rect.height));
      guides.push({ orientation: 'horizontal', positionMm: roundMm(bestYSnap.guidePos) });
      snappedY = true;
    }
  }

  if (snapToGrid && gridMm > 0) {
    if (!snappedX) {
      nextX = clamp(snapToGridValue(nextX, gridMm), 0, Math.max(0, page.widthMm - rect.width));
    }
    if (!snappedY) {
      nextY = clamp(snapToGridValue(nextY, gridMm), 0, Math.max(0, page.heightMm - rect.height));
    }
  }

  return {
    x: roundMm(nextX),
    y: roundMm(nextY),
    guides,
  };
};

/**
 * 8方向リサイズハンドル操作による新しい矩形（mm）を計算する。
 */
export const computeResizedRect = (params: {
  initial: RectMm;
  handle: ResizeHandle;
  deltaXMm: number;
  deltaYMm: number;
  page: PageMetrics;
  gridMm: number;
  snapToGrid: boolean;
  minWidthMm: number;
  minHeightMm: number;
}): RectMm => {
  const { initial, handle, deltaXMm, deltaYMm, page, gridMm, snapToGrid, minWidthMm, minHeightMm } =
    params;

  let left = initial.x;
  let right = initial.x + initial.width;
  let top = initial.y;
  let bottom = initial.y + initial.height;

  const snapIfNeeded = (val: number): number =>
    snapToGrid && gridMm > 0 ? snapToGridValue(val, gridMm) : roundMm(val);

  if (handle.includes('w')) {
    const raw = snapIfNeeded(initial.x + deltaXMm);
    left = clamp(raw, 0, right - minWidthMm);
  }
  if (handle.includes('e')) {
    const raw = snapIfNeeded(initial.x + initial.width + deltaXMm);
    right = clamp(raw, left + minWidthMm, page.widthMm);
  }
  if (handle.includes('n')) {
    const raw = snapIfNeeded(initial.y + deltaYMm);
    top = clamp(raw, 0, bottom - minHeightMm);
  }
  if (handle.includes('s')) {
    const raw = snapIfNeeded(initial.y + initial.height + deltaYMm);
    bottom = clamp(raw, top + minHeightMm, page.heightMm);
  }

  return {
    x: roundMm(left),
    y: roundMm(top),
    width: roundMm(Math.max(minWidthMm, right - left)),
    height: roundMm(Math.max(minHeightMm, bottom - top)),
  };
};

/**
 * 複数選択した要素の整列・均等配置・サイズ統一を計算する。
 */
export const alignSchemaItems = (
  items: readonly EditorSchemaItem[],
  selectedNames: ReadonlySet<string>,
  action: AlignmentAction,
  page: PageMetrics
): EditorSchemaItem[] => {
  const selected = items.filter((item) => selectedNames.has(item.name));
  if (selected.length < 2) {
    return [...items];
  }

  const minX = Math.min(...selected.map((i) => i.position.x));
  const maxRight = Math.max(...selected.map((i) => i.position.x + i.width));
  const centerX = (minX + maxRight) / 2;
  const minY = Math.min(...selected.map((i) => i.position.y));
  const maxBottom = Math.max(...selected.map((i) => i.position.y + i.height));
  const centerY = (minY + maxBottom) / 2;
  const firstSelected = selected[0];
  if (!firstSelected) return [...items];

  const patchMap = new Map<string, RectMm>();

  if (action === 'distributeH' && selected.length >= 3) {
    const sorted = [...selected].sort((a, b) => a.position.x - b.position.x);
    const totalWidths = sorted.reduce((acc, item) => acc + item.width, 0);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first && last) {
      const span = last.position.x + last.width - first.position.x;
      const gap = (span - totalWidths) / (sorted.length - 1);
      let cursor = first.position.x;
      for (const item of sorted) {
        patchMap.set(item.name, {
          x: roundMm(clamp(cursor, 0, Math.max(0, page.widthMm - item.width))),
          y: item.position.y,
          width: item.width,
          height: item.height,
        });
        cursor += item.width + gap;
      }
    }
  } else if (action === 'distributeV' && selected.length >= 3) {
    const sorted = [...selected].sort((a, b) => a.position.y - b.position.y);
    const totalHeights = sorted.reduce((acc, item) => acc + item.height, 0);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first && last) {
      const span = last.position.y + last.height - first.position.y;
      const gap = (span - totalHeights) / (sorted.length - 1);
      let cursor = first.position.y;
      for (const item of sorted) {
        patchMap.set(item.name, {
          x: item.position.x,
          y: roundMm(clamp(cursor, 0, Math.max(0, page.heightMm - item.height))),
          width: item.width,
          height: item.height,
        });
        cursor += item.height + gap;
      }
    }
  } else {
    for (const item of selected) {
      let nextX = item.position.x;
      let nextY = item.position.y;
      let nextW = item.width;
      let nextH = item.height;

      switch (action) {
        case 'left':
          nextX = minX;
          break;
        case 'centerX':
          nextX = centerX - item.width / 2;
          break;
        case 'right':
          nextX = maxRight - item.width;
          break;
        case 'top':
          nextY = minY;
          break;
        case 'centerY':
          nextY = centerY - item.height / 2;
          break;
        case 'bottom':
          nextY = maxBottom - item.height;
          break;
        case 'sameWidth':
          nextW = firstSelected.width;
          break;
        case 'sameHeight':
          nextH = firstSelected.height;
          break;
        default:
          break;
      }

      const { minWidth, minHeight } = getMinDimensionsMm(item.type);
      patchMap.set(
        item.name,
        clampRectToPage(
          { x: nextX, y: nextY, width: nextW, height: nextH },
          page,
          minWidth,
          minHeight
        )
      );
    }
  }

  return items.map((item) => {
    const next = patchMap.get(item.name);
    if (!next) return item;
    return {
      ...item,
      position: { x: next.x, y: next.y },
      width: next.width,
      height: next.height,
    };
  });
};

/**
 * 固定枠サブテーブル改ページおよび追加サブテーブルリピーター設定に基づき、
 * 2行目以降の自動展開位置をゴースト枠として計算する。
 */
export const computeSubtableGhostRects = (params: {
  items: readonly EditorSchemaItem[];
  bindings: readonly FieldBinding[];
  pagination: SubtablePagination;
  repeaters?: readonly SubtableRepeater[];
  isContinuation: boolean;
  pageIndex?: number;
  page: PageMetrics;
}): SubtableGhostRect[] => {
  const {
    items,
    bindings,
    pagination,
    repeaters = [],
    isContinuation,
    pageIndex = 0,
    page,
  } = params;
  const bindingMap = new Map(bindings.map((b) => [b.schemaName, b]));
  const repeaterMap = new Map(repeaters.map((r) => [r.subtableCode, r]));
  const ghosts: SubtableGhostRect[] = [];
  // 自動改ページは 1 ページ目（pageIndex === 0）と続紙（isContinuation）のみ適用される
  const paginationAppliesHere = isContinuation || pageIndex === 0;

  for (const item of items) {
    if (item.type === 'table') continue;
    const binding = bindingMap.get(item.name);
    if (binding?.sourceType !== 'subtable-column' || !binding.subtableCode) {
      continue;
    }

    let rowLimit = 0;
    let rowHeightMm = 8;
    let yOffset = 0;

    if (
      paginationAppliesHere &&
      pagination.enabled &&
      pagination.subtableCode === binding.subtableCode
    ) {
      rowLimit = isContinuation ? pagination.rowsPerContinuationPage : pagination.rowsPerFirstPage;
      rowHeightMm = pagination.rowHeightMm;
      yOffset = isContinuation ? pagination.continuationStartYOffsetMm : 0;
    } else {
      const repeater = repeaterMap.get(binding.subtableCode);
      if (!repeater) continue;
      rowLimit = repeater.maxRows;
      rowHeightMm = repeater.rowHeightMm;
    }

    if (rowLimit <= 0) continue;

    // 1行目（rowIdx === 0）も続紙オフセットがある場合はプレビュー表示、通常は 2行目（rowIdx >= 1）から表示
    const startRow = isContinuation && yOffset !== 0 ? 0 : 1;
    for (let rowIdx = startRow; rowIdx < rowLimit; rowIdx += 1) {
      const y = roundMm(item.position.y + yOffset + rowIdx * rowHeightMm);
      const overflowsPage = y < 0 || y + item.height > page.heightMm;
      ghosts.push({
        key: `${item.name}__ghost_${rowIdx}`,
        sourceSchemaName: item.name,
        rowIndex: rowIdx + 1,
        x: item.position.x,
        y,
        width: item.width,
        height: item.height,
        overflowsPage,
      });
    }
  }

  return ghosts;
};

/** 2つの矩形が交差するか判定する（ラバーバンド範囲選択用） */
export const rectsIntersect = (a: RectMm, b: RectMm): boolean =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
