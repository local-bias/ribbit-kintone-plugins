import { Alert, Button } from '@repo/design-system';
import { Image as ImageIcon, Layers, Table2 } from 'lucide-react';
import { type DragEvent, type FC, type PointerEvent, useMemo, useRef, useState } from 'react';
import {
  clamp,
  computeResizedRect,
  computeSubtableGhostRects,
  getMinDimensionsMm,
  MM_PER_PT,
  mmToPx,
  PX_PER_MM,
  pxToMm,
  rectsIntersect,
  roundMm,
  snapMovingRect,
} from '@/lib/editor/geometry';
import {
  type EditorSchemaItem,
  PALETTE_DRAG_MIME,
  type PageMetrics,
  type PaletteDragPayload,
  type RectMm,
  type ResizeHandle,
  type SnapGuide,
} from '@/lib/editor/types';
import {
  type FieldBinding,
  SUBTABLE_ROW_NUMBER_COLUMN,
  type SubtablePagination,
  type SubtableRepeater,
} from '@/schema/report-template';

type MappingCanvasProps = {
  page: PageMetrics;
  backdropImageUrl: string | null;
  backdropLoading: boolean;
  items: readonly EditorSchemaItem[];
  bindings: readonly FieldBinding[];
  pagination: SubtablePagination;
  repeaters: readonly SubtableRepeater[];
  isContinuation: boolean;
  pageIndex: number;
  continuationInheritsFirstPage: boolean;
  selectedNames: ReadonlySet<string>;
  zoom: number;
  showGrid: boolean;
  snapEnabled: boolean;
  gridMm: number;
  onSelectNames: (names: ReadonlySet<string>) => void;
  onLiveUpdateItems: (nextItems: EditorSchemaItem[]) => void;
  onCommitItems: (beforeItems: EditorSchemaItem[], afterItems: EditorSchemaItem[]) => void;
  onDropPaletteItem: (payload: PaletteDragPayload, dropPointMm: { x: number; y: number }) => void;
  onInitializeContinuation: () => void;
  onDraggingChange?: (dragging: boolean) => void;
};

type DragSession =
  | {
      kind: 'move';
      pointerId: number;
      captureTarget: HTMLElement;
      startClientX: number;
      startClientY: number;
      beforeItems: EditorSchemaItem[];
      primaryName: string;
      initialRects: Map<string, RectMm>;
      groupBounds: { minX: number; maxRight: number; minY: number; maxBottom: number };
      otherRects: RectMm[];
      moved: boolean;
      latestItems: EditorSchemaItem[];
    }
  | {
      kind: 'resize';
      pointerId: number;
      captureTarget: HTMLElement;
      startClientX: number;
      startClientY: number;
      beforeItems: EditorSchemaItem[];
      targetName: string;
      handle: ResizeHandle;
      initialRect: RectMm;
      itemType: string;
      moved: boolean;
      latestItems: EditorSchemaItem[];
    }
  | {
      kind: 'marquee';
      pointerId: number;
      captureTarget: HTMLElement;
      startMm: { x: number; y: number };
      currentMm: { x: number; y: number };
      additive: boolean;
      baseSelected: Set<string>;
    };

const RESIZE_HANDLES: ReadonlyArray<{
  handle: ResizeHandle;
  cursor: string;
  positionClass: string;
}> = [
  { handle: 'nw', cursor: 'nwse-resize', positionClass: '-top-1 -left-1' },
  { handle: 'n', cursor: 'ns-resize', positionClass: '-top-1 left-1/2 -translate-x-1/2' },
  { handle: 'ne', cursor: 'nesw-resize', positionClass: '-top-1 -right-1' },
  { handle: 'e', cursor: 'ew-resize', positionClass: 'top-1/2 -right-1 -translate-y-1/2' },
  { handle: 'se', cursor: 'nwse-resize', positionClass: '-bottom-1 -right-1' },
  { handle: 's', cursor: 'ns-resize', positionClass: '-bottom-1 left-1/2 -translate-x-1/2' },
  { handle: 'sw', cursor: 'nesw-resize', positionClass: '-bottom-1 -left-1' },
  { handle: 'w', cursor: 'ew-resize', positionClass: 'top-1/2 -left-1 -translate-y-1/2' },
];

const getSourceAccentClasses = (
  binding: FieldBinding | undefined,
  selected: boolean
): { box: string; tag: string } => {
  if (selected) {
    return {
      box: 'border-primary ring-2 ring-ring',
      tag: 'bg-primary text-primary-fg',
    };
  }
  switch (binding?.sourceType) {
    case 'field':
      return {
        box: 'border-primary-border bg-primary-wash/40 hover:border-primary',
        tag: 'bg-primary-wash text-primary',
      };
    case 'subtable-column':
      return {
        box: 'border-highlight-border bg-highlight-wash/45 hover:border-highlight',
        tag: 'bg-highlight-wash text-highlight-fg',
      };
    case 'system':
      return {
        box: 'border-success-border bg-success-wash/45 hover:border-success',
        tag: 'bg-success-wash text-success-fg',
      };
    default:
      return {
        box: 'border-border-strong/70 hover:border-primary',
        tag: 'bg-surface-subtle text-fg-muted',
      };
  }
};

export const MappingCanvas: FC<MappingCanvasProps> = ({
  page,
  backdropImageUrl,
  backdropLoading,
  items,
  bindings,
  pagination,
  repeaters,
  isContinuation,
  pageIndex,
  continuationInheritsFirstPage,
  selectedNames,
  zoom,
  showGrid,
  snapEnabled,
  gridMm,
  onSelectNames,
  onLiveUpdateItems,
  onCommitItems,
  onDropPaletteItem,
  onInitializeContinuation,
  onDraggingChange,
}) => {
  const sheetRef = useRef<HTMLElement | null>(null);
  const cursorTextRef = useRef<HTMLSpanElement | null>(null);
  const sessionRef = useRef<DragSession | null>(null);

  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [marqueeRect, setMarqueeRect] = useState<RectMm | null>(null);
  const [dropPreviewMm, setDropPreviewMm] = useState<{ x: number; y: number } | null>(null);

  const bindingMap = useMemo(() => new Map(bindings.map((b) => [b.schemaName, b])), [bindings]);

  const ghostRects = useMemo(
    () =>
      computeSubtableGhostRects({
        items,
        bindings,
        pagination,
        repeaters,
        isContinuation,
        pageIndex,
        page,
      }),
    [items, bindings, pagination, repeaters, isContinuation, pageIndex, page]
  );

  const sheetWidthPx = mmToPx(page.widthMm, zoom);
  const sheetHeightPx = mmToPx(page.heightMm, zoom);
  const gridPx = Math.max(2, mmToPx(gridMm, zoom));
  const majorGridPx = mmToPx(10, zoom);

  const getRelativeMm = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = sheetRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: roundMm(clamp(pxToMm(clientX - rect.left, zoom), 0, page.widthMm)),
      y: roundMm(clamp(pxToMm(clientY - rect.top, zoom), 0, page.heightMm)),
    };
  };

  const finishDragSession = (commit: boolean) => {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    onDraggingChange?.(false);
    setGuides([]);
    setMarqueeRect(null);

    if (session.captureTarget.hasPointerCapture(session.pointerId)) {
      try {
        session.captureTarget.releasePointerCapture(session.pointerId);
      } catch {
        // 既に解放済みの場合は無視
      }
    }

    if (commit && (session.kind === 'move' || session.kind === 'resize') && session.moved) {
      onCommitItems(session.beforeItems, session.latestItems);
    }
  };

  // ─── ドラッグ＆ドロップ受け入れ ────────────────────
  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (continuationInheritsFirstPage) return;
    if (!event.dataTransfer.types.includes(PALETTE_DRAG_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    const pos = getRelativeMm(event.clientX, event.clientY);
    if (pos) setDropPreviewMm(pos);
  };

  const handleDragLeave = () => {
    setDropPreviewMm(null);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    setDropPreviewMm(null);
    if (continuationInheritsFirstPage) return;
    const raw = event.dataTransfer.getData(PALETTE_DRAG_MIME);
    if (!raw) return;
    event.preventDefault();
    try {
      const payload = JSON.parse(raw) as PaletteDragPayload;
      const pos = getRelativeMm(event.clientX, event.clientY) ?? { x: 20, y: 20 };
      const snappedX =
        snapEnabled && gridMm > 0 ? roundMm(Math.round(pos.x / gridMm) * gridMm) : pos.x;
      const snappedY =
        snapEnabled && gridMm > 0 ? roundMm(Math.round(pos.y / gridMm) * gridMm) : pos.y;
      onDropPaletteItem(payload, { x: snappedX, y: snappedY });
    } catch {
      // 不正なペイロードは無視
    }
  };

  const blurActiveEditableElement = () => {
    const root = sheetRef.current?.getRootNode();
    const activeEl =
      root instanceof ShadowRoot
        ? root.activeElement
        : typeof document !== 'undefined'
          ? document.activeElement
          : null;
    if (
      activeEl instanceof HTMLElement &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT')
    ) {
      activeEl.blur();
    }
  };

  // ─── 要素の移動ドラッグ開始 ────────────────────────
  const handleItemPointerDown = (event: PointerEvent<HTMLDivElement>, item: EditorSchemaItem) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    blurActiveEditableElement();

    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    let nextSelected: Set<string>;
    if (additive) {
      nextSelected = new Set(selectedNames);
      if (nextSelected.has(item.name)) {
        nextSelected.delete(item.name);
      } else {
        nextSelected.add(item.name);
      }
      onSelectNames(nextSelected);
      return;
    }

    if (selectedNames.has(item.name)) {
      nextSelected = new Set(selectedNames);
    } else {
      nextSelected = new Set([item.name]);
      onSelectNames(nextSelected);
    }

    if (continuationInheritsFirstPage) return;

    const initialRects = new Map<string, RectMm>();
    const otherRects: RectMm[] = [];
    let minX = Number.POSITIVE_INFINITY;
    let maxRight = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxBottom = Number.NEGATIVE_INFINITY;

    for (const candidate of items) {
      const rect: RectMm = {
        x: candidate.position.x,
        y: candidate.position.y,
        width: candidate.width,
        height: candidate.height,
      };
      if (nextSelected.has(candidate.name)) {
        initialRects.set(candidate.name, rect);
        minX = Math.min(minX, rect.x);
        maxRight = Math.max(maxRight, rect.x + rect.width);
        minY = Math.min(minY, rect.y);
        maxBottom = Math.max(maxBottom, rect.y + rect.height);
      } else {
        otherRects.push(rect);
      }
    }

    const beforeItems = items.map((i) => ({ ...i, position: { ...i.position } }));
    const captureTarget = event.currentTarget;
    captureTarget.setPointerCapture(event.pointerId);
    onDraggingChange?.(true);

    sessionRef.current = {
      kind: 'move',
      pointerId: event.pointerId,
      captureTarget,
      startClientX: event.clientX,
      startClientY: event.clientY,
      beforeItems,
      primaryName: item.name,
      initialRects,
      groupBounds: { minX, maxRight, minY, maxBottom },
      otherRects,
      moved: false,
      latestItems: beforeItems,
    };
  };

  // ─── リサイズハンドル操作開始 ───────────────────────
  const handleResizePointerDown = (
    event: PointerEvent<HTMLDivElement>,
    item: EditorSchemaItem,
    handle: ResizeHandle
  ) => {
    if (event.button !== 0 || continuationInheritsFirstPage) return;
    event.stopPropagation();
    blurActiveEditableElement();

    const beforeItems = items.map((i) => ({ ...i, position: { ...i.position } }));
    const captureTarget = event.currentTarget;
    captureTarget.setPointerCapture(event.pointerId);
    onDraggingChange?.(true);

    sessionRef.current = {
      kind: 'resize',
      pointerId: event.pointerId,
      captureTarget,
      startClientX: event.clientX,
      startClientY: event.clientY,
      beforeItems,
      targetName: item.name,
      handle,
      initialRect: {
        x: item.position.x,
        y: item.position.y,
        width: item.width,
        height: item.height,
      },
      itemType: item.type,
      moved: false,
      latestItems: beforeItems,
    };
  };

  // ─── 用紙空白部での範囲選択開始 ────────────────────
  const handleSheetPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    blurActiveEditableElement();
    sheetRef.current?.focus({ preventScroll: true });
    const pos = getRelativeMm(event.clientX, event.clientY);
    if (!pos) return;
    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    if (!additive) {
      onSelectNames(new Set());
    }
    const captureTarget = event.currentTarget;
    captureTarget.setPointerCapture(event.pointerId);
    onDraggingChange?.(true);

    sessionRef.current = {
      kind: 'marquee',
      pointerId: event.pointerId,
      captureTarget,
      startMm: pos,
      currentMm: pos,
      additive,
      baseSelected: additive ? new Set(selectedNames) : new Set(),
    };
  };

  // ─── 共通 PointerMove / PointerUp ─────────────────
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pos = getRelativeMm(event.clientX, event.clientY);
    if (pos && cursorTextRef.current) {
      cursorTextRef.current.textContent = `カーソル: X ${pos.x.toFixed(1)} mm / Y ${pos.y.toFixed(1)} mm`;
    }

    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    if (session.kind === 'move') {
      const dxPx = event.clientX - session.startClientX;
      const dyPx = event.clientY - session.startClientY;
      if (!session.moved && Math.hypot(dxPx, dyPx) < 2) return;
      session.moved = true;

      const rawDxMm = pxToMm(dxPx, zoom);
      const rawDyMm = pxToMm(dyPx, zoom);
      const primaryInitial = session.initialRects.get(session.primaryName);
      if (!primaryInitial) return;

      const snapped = snapMovingRect({
        rect: {
          x: primaryInitial.x + rawDxMm,
          y: primaryInitial.y + rawDyMm,
          width: primaryInitial.width,
          height: primaryInitial.height,
        },
        otherRects: session.otherRects,
        page,
        gridMm,
        snapToGrid: snapEnabled && !event.altKey,
        snapToGuides: snapEnabled && !event.altKey,
      });

      // 選択グループ全体の外接矩形で許容移動量を制限し、端での相対位置崩れを防ぐ
      const { minX, maxRight, minY, maxBottom } = session.groupBounds;
      const minAllowedDx = -minX;
      const maxAllowedDx = Math.max(minAllowedDx, page.widthMm - maxRight);
      const minAllowedDy = -minY;
      const maxAllowedDy = Math.max(minAllowedDy, page.heightMm - maxBottom);

      const appliedDx = roundMm(clamp(snapped.x - primaryInitial.x, minAllowedDx, maxAllowedDx));
      const appliedDy = roundMm(clamp(snapped.y - primaryInitial.y, minAllowedDy, maxAllowedDy));
      setGuides(snapped.guides);

      const nextItems = session.beforeItems.map((candidate) => {
        const init = session.initialRects.get(candidate.name);
        if (!init) return candidate;
        return {
          ...candidate,
          position: {
            x: roundMm(init.x + appliedDx),
            y: roundMm(init.y + appliedDy),
          },
        };
      });
      session.latestItems = nextItems;
      onLiveUpdateItems(nextItems);
    } else if (session.kind === 'resize') {
      const dxMm = pxToMm(event.clientX - session.startClientX, zoom);
      const dyMm = pxToMm(event.clientY - session.startClientY, zoom);
      session.moved = true;

      const { minWidth, minHeight } = getMinDimensionsMm(session.itemType);
      const nextRect = computeResizedRect({
        initial: session.initialRect,
        handle: session.handle,
        deltaXMm: dxMm,
        deltaYMm: dyMm,
        page,
        gridMm,
        snapToGrid: snapEnabled && !event.altKey,
        minWidthMm: minWidth,
        minHeightMm: minHeight,
      });

      const nextItems = session.beforeItems.map((candidate) =>
        candidate.name === session.targetName
          ? {
              ...candidate,
              position: { x: nextRect.x, y: nextRect.y },
              width: nextRect.width,
              height: nextRect.height,
            }
          : candidate
      );
      session.latestItems = nextItems;
      onLiveUpdateItems(nextItems);
    } else if (session.kind === 'marquee' && pos) {
      session.currentMm = pos;
      const rect: RectMm = {
        x: Math.min(session.startMm.x, pos.x),
        y: Math.min(session.startMm.y, pos.y),
        width: Math.abs(pos.x - session.startMm.x),
        height: Math.abs(pos.y - session.startMm.y),
      };
      setMarqueeRect(rect);

      if (rect.width >= 1 || rect.height >= 1) {
        const nextSet = new Set(session.baseSelected);
        for (const item of items) {
          const itemRect: RectMm = {
            x: item.position.x,
            y: item.position.y,
            width: item.width,
            height: item.height,
          };
          if (rectsIntersect(rect, itemRect)) {
            nextSet.add(item.name);
          }
        }
        onSelectNames(nextSet);
      }
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    finishDragSession(true);
  };

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    finishDragSession(true);
  };

  const xTicks = useMemo(() => {
    const arr: number[] = [];
    for (let mm = 0; mm <= page.widthMm; mm += 10) arr.push(mm);
    return arr;
  }, [page.widthMm]);

  const yTicks = useMemo(() => {
    const arr: number[] = [];
    for (let mm = 0; mm <= page.heightMm; mm += 10) arr.push(mm);
    return arr;
  }, [page.heightMm]);

  // 現在ページ上に存在する選択要素のみをカウントし、単一選択時のみリサイズハンドルを表示
  const selectedOnCurrentPage = useMemo(
    () => items.filter((i) => selectedNames.has(i.name)),
    [items, selectedNames]
  );
  const singleSelectedName =
    selectedOnCurrentPage.length === 1 ? (selectedOnCurrentPage[0]?.name ?? null) : null;

  return (
    <div className='relative flex flex-1 flex-col min-w-0 min-h-0 bg-bg-subtle'>
      {/* 続紙継承バナー */}
      {continuationInheritsFirstPage && (
        <div className='shrink-0 border-b border-hairline bg-surface px-4 py-2'>
          <Alert
            tone='info'
            action={
              <Button
                variant='primary'
                size='sm'
                startIcon={<Layers className='h-3.5 w-3.5' strokeWidth={1.75} />}
                onClick={onInitializeContinuation}
              >
                1ページ目からコピーして続紙を独立編集
              </Button>
            }
          >
            続紙（2ページ目以降）は現在 1
            ページ目のレイアウトを再利用しています。続紙だけ位置や項目を変えたい場合は独立編集を開始してください。
          </Alert>
        </div>
      )}

      {/* スクロール可能なキャンバス領域 */}
      <div
        className='relative flex-1 overflow-auto p-6 pb-16'
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handlePointerCancel}
      >
        <div className='mx-auto w-fit'>
          {/* ルーラー＋シートグリッド */}
          <div className='inline-grid grid-cols-[auto_auto] grid-rows-[auto_auto]'>
            {/* 左上コーナー */}
            <div className='flex h-5 w-6 items-center justify-center border-r border-b border-hairline bg-surface text-2xs text-fg-subtle select-none'>
              mm
            </div>

            {/* 上ルーラー */}
            <div
              className='relative h-5 border-b border-hairline bg-surface overflow-hidden select-none'
              style={{ width: sheetWidthPx }}
              aria-hidden='true'
            >
              {xTicks.map((mm) => (
                <div
                  key={`xt-${mm}`}
                  className='absolute top-0 bottom-0 border-l border-border/60 pl-0.5 text-2xs text-fg-subtle leading-none'
                  style={{ left: mmToPx(mm, zoom) }}
                >
                  {mm > 0 ? mm : ''}
                </div>
              ))}
            </div>

            {/* 左ルーラー */}
            <div
              className='relative w-6 border-r border-hairline bg-surface overflow-hidden select-none'
              style={{ height: sheetHeightPx }}
              aria-hidden='true'
            >
              {yTicks.map((mm) => (
                <div
                  key={`yt-${mm}`}
                  className='absolute left-0 right-0 border-t border-border/60 pt-0.5 text-center text-2xs text-fg-subtle leading-none'
                  style={{ top: mmToPx(mm, zoom) }}
                >
                  {mm > 0 ? mm : ''}
                </div>
              ))}
            </div>

            {/* 用紙シート本体（はみ出し警告ゴーストや端ハンドルを隠さないため overflow-visible） */}
            <section
              ref={sheetRef}
              tabIndex={-1}
              aria-label='帳票キャンバス'
              onPointerDown={handleSheetPointerDown}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className='relative bg-white shadow-elev-3 select-none outline-none'
              style={{
                width: sheetWidthPx,
                height: sheetHeightPx,
              }}
            >
              {/* 背景レイヤー（下敷きPDF画像とグリッドのみクリップ） */}
              <div className='pointer-events-none absolute inset-0 overflow-hidden'>
                {backdropImageUrl && (
                  <img
                    src={backdropImageUrl}
                    alt='下敷きPDFページ'
                    draggable={false}
                    className='absolute inset-0 h-full w-full object-fill'
                  />
                )}

                {showGrid && (
                  <svg className='absolute inset-0 h-full w-full' aria-hidden='true'>
                    <defs>
                      <pattern
                        id='rb-pdf-grid-minor'
                        width={gridPx}
                        height={gridPx}
                        patternUnits='userSpaceOnUse'
                      >
                        <path
                          d={`M ${gridPx} 0 L 0 0 0 ${gridPx}`}
                          fill='none'
                          stroke='currentColor'
                          strokeOpacity='0.09'
                          strokeWidth='1'
                        />
                      </pattern>
                      <pattern
                        id='rb-pdf-grid-major'
                        width={majorGridPx}
                        height={majorGridPx}
                        patternUnits='userSpaceOnUse'
                      >
                        <path
                          d={`M ${majorGridPx} 0 L 0 0 0 ${majorGridPx}`}
                          fill='none'
                          stroke='currentColor'
                          strokeOpacity='0.18'
                          strokeWidth='1'
                        />
                      </pattern>
                    </defs>
                    <rect
                      width='100%'
                      height='100%'
                      fill='url(#rb-pdf-grid-minor)'
                      className='text-primary'
                    />
                    <rect
                      width='100%'
                      height='100%'
                      fill='url(#rb-pdf-grid-major)'
                      className='text-primary'
                    />
                  </svg>
                )}

                {backdropLoading && (
                  <div className='absolute inset-0 flex items-center justify-center bg-surface/60 text-xs font-medium text-fg-muted'>
                    PDF ページを描画中...
                  </div>
                )}
              </div>

              {/* サブテーブル固定枠改ページ：展開行ゴーストプレビュー */}
              {ghostRects.map((ghost) => (
                <div
                  key={ghost.key}
                  className={`pointer-events-none absolute flex items-center justify-end border border-dashed px-1 text-2xs ${
                    ghost.overflowsPage
                      ? 'border-destructive bg-destructive-wash text-destructive-fg-soft'
                      : 'border-highlight-border bg-highlight-wash/50 text-highlight-fg'
                  }`}
                  style={{
                    left: mmToPx(ghost.x, zoom),
                    top: mmToPx(ghost.y, zoom),
                    width: mmToPx(ghost.width, zoom),
                    height: mmToPx(ghost.height, zoom),
                  }}
                >
                  <span className='truncate tabular-nums'>
                    {ghost.overflowsPage ? `⚠ 行${ghost.rowIndex} はみ出し` : `行${ghost.rowIndex}`}
                  </span>
                </div>
              ))}

              {/* 配置済み要素 */}
              {items.map((item) => {
                const selected = selectedNames.has(item.name);
                const showHandles =
                  selected && singleSelectedName === item.name && !continuationInheritsFirstPage;
                const binding = bindingMap.get(item.name);
                const accent = getSourceAccentClasses(binding, selected);

                const leftPx = mmToPx(item.position.x, zoom);
                const topPx = mmToPx(item.position.y, zoom);
                const widthPx = Math.max(4, mmToPx(item.width, zoom));
                const heightPx = Math.max(4, mmToPx(item.height, zoom));

                const labelTag =
                  binding?.sourceType === 'field' && binding.fieldCode
                    ? binding.fieldCode
                    : binding?.sourceType === 'subtable-column' && binding.subtableColumnCode
                      ? binding.subtableColumnCode === SUBTABLE_ROW_NUMBER_COLUMN
                        ? `${binding.subtableCode}.No.`
                        : `${binding.subtableCode}.${binding.subtableColumnCode}`
                      : binding?.sourceType === 'system'
                        ? `sys:${binding.systemKey}`
                        : item.name;

                return (
                  <div
                    key={item.name}
                    role='application'
                    aria-roledescription='帳票要素'
                    // biome-ignore lint/a11y/noNoninteractiveTabindex: キャンバス要素のキーボード選択と矢印キー微調整のためフォーカスを許可
                    tabIndex={0}
                    aria-label={`要素 ${item.name}`}
                    onPointerDown={(e) => handleItemPointerDown(e, item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectNames(new Set([item.name]));
                      }
                    }}
                    className={`group absolute box-border border transition-shadow outline-none ${
                      continuationInheritsFirstPage ? 'cursor-default' : 'cursor-move'
                    } ${accent.box}`}
                    style={{
                      left: leftPx,
                      top: topPx,
                      width: widthPx,
                      height: heightPx,
                    }}
                  >
                    {renderElementContent(item, binding, zoom)}

                    {/* 選択中またはホバー時に要素タグを上端に小さく表示 */}
                    <div
                      className={`pointer-events-none absolute -top-4 left-0 max-w-44 truncate rounded-control px-1 py-0.25 text-2xs font-medium leading-none shadow-elev-1 ${
                        selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      } ${accent.tag}`}
                    >
                      {labelTag}
                    </div>

                    {/* 8方向リサイズハンドル */}
                    {showHandles &&
                      RESIZE_HANDLES.map(({ handle, cursor, positionClass }) => (
                        <div
                          key={handle}
                          onPointerDown={(e) => handleResizePointerDown(e, item, handle)}
                          className={`absolute h-2 w-2 rounded-control border border-primary bg-white ${positionClass}`}
                          style={{ cursor }}
                        />
                      ))}
                  </div>
                );
              })}

              {/* スマートガイド */}
              {guides.map((guide) =>
                guide.orientation === 'vertical' ? (
                  <div
                    key={`gv-${guide.positionMm}`}
                    className='pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-primary'
                    style={{ left: mmToPx(guide.positionMm, zoom) }}
                  />
                ) : (
                  <div
                    key={`gh-${guide.positionMm}`}
                    className='pointer-events-none absolute left-0 right-0 border-t border-dashed border-primary'
                    style={{ top: mmToPx(guide.positionMm, zoom) }}
                  />
                )
              )}

              {/* ラバーバンド範囲選択矩形 */}
              {marqueeRect && (
                <div
                  className='pointer-events-none absolute border border-primary bg-primary-wash/40'
                  style={{
                    left: mmToPx(marqueeRect.x, zoom),
                    top: mmToPx(marqueeRect.y, zoom),
                    width: mmToPx(marqueeRect.width, zoom),
                    height: mmToPx(marqueeRect.height, zoom),
                  }}
                />
              )}

              {/* D&D ドロップ位置プレビュー */}
              {dropPreviewMm && (
                <div
                  className='pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-control border-2 border-dashed border-primary bg-primary-wash/50 px-2 py-1 text-2xs font-semibold text-primary whitespace-nowrap'
                  style={{
                    left: mmToPx(dropPreviewMm.x, zoom),
                    top: mmToPx(dropPreviewMm.y, zoom),
                  }}
                >
                  ここに配置 ({dropPreviewMm.x}, {dropPreviewMm.y}mm)
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* 下部ステータスバー（カーソル座標は ref で直接更新しホバー再描画を回避） */}
      <div className='flex shrink-0 items-center justify-between gap-4 border-t border-hairline bg-surface px-4 py-1 text-2xs text-fg-muted'>
        <div className='flex items-center gap-3 tabular-nums'>
          <span>
            用紙: {page.widthMm} × {page.heightMm} mm
          </span>
          <span ref={cursorTextRef} />
          {ghostRects.some((g) => g.overflowsPage) && (
            <span className='font-semibold text-destructive-fg-soft'>
              警告: サブテーブル展開行の一部が用紙下端からはみ出しています
            </span>
          )}
        </div>
        <div className='hidden sm:flex items-center gap-3 text-fg-subtle'>
          <span>矢印キー: 0.5mm移動 (Shift+矢印: 5mm)</span>
          <span>Altドラッグ: スナップ一時解除</span>
          <span>Ctrl+D: 複製 / Delete: 削除</span>
        </div>
      </div>
    </div>
  );
};

const renderElementContent = (
  item: EditorSchemaItem,
  binding: FieldBinding | undefined,
  zoom: number
) => {
  const rec = item as Record<string, unknown>;

  if (item.type === 'rectangle') {
    const borderWidthMm = typeof rec.borderWidth === 'number' ? rec.borderWidth : 0.5;
    const borderColor =
      typeof rec.borderColor === 'string' && rec.borderColor ? rec.borderColor : '#000000';
    const fillColor = typeof rec.color === 'string' && rec.color ? rec.color : 'transparent';
    return (
      <div
        className='h-full w-full box-border'
        style={{
          borderWidth: borderWidthMm > 0 ? Math.max(1, mmToPx(borderWidthMm, zoom)) : 0,
          borderStyle: 'solid',
          borderColor,
          backgroundColor: fillColor,
        }}
      />
    );
  }

  if (item.type === 'ellipse') {
    const borderWidthMm = typeof rec.borderWidth === 'number' ? rec.borderWidth : 0.5;
    const borderColor =
      typeof rec.borderColor === 'string' && rec.borderColor ? rec.borderColor : '#000000';
    const fillColor = typeof rec.color === 'string' && rec.color ? rec.color : 'transparent';
    return (
      <div
        className='h-full w-full box-border rounded-pill'
        style={{
          borderWidth: borderWidthMm > 0 ? Math.max(1, mmToPx(borderWidthMm, zoom)) : 0,
          borderStyle: 'solid',
          borderColor,
          backgroundColor: fillColor,
        }}
      />
    );
  }

  if (item.type === 'line') {
    const color = typeof rec.color === 'string' && rec.color ? rec.color : '#000000';
    return <div className='h-full w-full' style={{ backgroundColor: color }} />;
  }

  if (item.type === 'image') {
    const content = typeof rec.content === 'string' ? rec.content : '';
    if (content.startsWith('data:image/')) {
      return (
        <img
          src={content}
          alt={item.name}
          draggable={false}
          className='h-full w-full object-contain pointer-events-none'
        />
      );
    }
    return (
      <div className='flex h-full w-full flex-col items-center justify-center gap-0.5 overflow-hidden px-1 text-center text-fg-muted'>
        <ImageIcon className='h-4 w-4 shrink-0' strokeWidth={1.5} />
        <span className='max-w-full truncate text-2xs'>
          {binding?.sourceType === 'field' && binding.fieldCode ? binding.fieldCode : '画像'}
        </span>
      </div>
    );
  }

  if (item.type === 'table') {
    return (
      <div className='flex h-full w-full items-center justify-center gap-1 overflow-hidden px-1 text-2xs text-fg-muted'>
        <Table2 className='h-3.5 w-3.5 shrink-0' strokeWidth={1.75} />
        <span className='truncate'>テーブル: {item.name}</span>
      </div>
    );
  }

  // テキスト系（text / multiVariableText / date 等）
  const fontSizePt = typeof rec.fontSize === 'number' ? rec.fontSize : 10;
  const fontSizePx = Math.max(6, fontSizePt * MM_PER_PT * PX_PER_MM * zoom);
  const alignment =
    rec.alignment === 'center' || rec.alignment === 'right' ? rec.alignment : 'left';
  const vAlign =
    rec.verticalAlignment === 'middle' || rec.verticalAlignment === 'bottom'
      ? rec.verticalAlignment
      : 'top';
  const fontColor = typeof rec.fontColor === 'string' && rec.fontColor ? rec.fontColor : '#000000';
  const backgroundColor =
    typeof rec.backgroundColor === 'string' && rec.backgroundColor
      ? rec.backgroundColor
      : 'transparent';
  const lineHeight = typeof rec.lineHeight === 'number' ? rec.lineHeight : 1.2;
  const displayText =
    typeof rec.content === 'string' && rec.content.length > 0 ? rec.content : item.name;

  const justifyClass =
    alignment === 'center'
      ? 'justify-center text-center'
      : alignment === 'right'
        ? 'justify-end text-right'
        : 'justify-start text-left';
  const alignClass =
    vAlign === 'middle' ? 'items-center' : vAlign === 'bottom' ? 'items-end' : 'items-start';

  return (
    <div
      className={`flex h-full w-full overflow-hidden px-0.5 ${justifyClass} ${alignClass}`}
      style={{
        fontSize: fontSizePx,
        color: fontColor,
        backgroundColor,
        lineHeight,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
    >
      {displayText}
    </div>
  );
};
