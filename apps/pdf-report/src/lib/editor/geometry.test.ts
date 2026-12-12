import { describe, expect, it } from 'vitest';
import { createDefaultFieldFormat, type FieldBinding } from '@/schema/report-template';
import {
  alignSchemaItems,
  computeResizedRect,
  computeSubtableGhostRects,
  rectsIntersect,
  snapMovingRect,
} from './geometry';
import type { EditorSchemaItem, PageMetrics } from './types';

const A4: PageMetrics = { widthMm: 210, heightMm: 297 };

const makeItem = (
  name: string,
  x: number,
  y: number,
  width: number,
  height: number
): EditorSchemaItem => ({
  name,
  type: 'text',
  position: { x, y },
  width,
  height,
});

describe('snapMovingRect', () => {
  it('他要素の左端・上端にスマートガイドで吸着する', () => {
    const result = snapMovingRect({
      rect: { x: 20.8, y: 40.7, width: 50, height: 10 },
      otherRects: [{ x: 20, y: 40, width: 30, height: 10 }],
      page: A4,
      gridMm: 1,
      snapToGrid: true,
      snapToGuides: true,
      thresholdMm: 1.5,
    });

    expect(result.x).toBe(20);
    expect(result.y).toBe(40);
    expect(result.guides).toEqual([
      { orientation: 'vertical', positionMm: 20 },
      { orientation: 'horizontal', positionMm: 40 },
    ]);
  });

  it('スマートガイド対象がないときはグリッドにスナップしページ内にクランプする', () => {
    const result = snapMovingRect({
      rect: { x: 180.6, y: 295, width: 40, height: 10 },
      otherRects: [],
      page: A4,
      gridMm: 2,
      snapToGrid: true,
      snapToGuides: false,
    });

    expect(result.x).toBe(170);
    expect(result.y).toBe(287);
    expect(result.guides).toEqual([]);
  });
});

describe('computeResizedRect', () => {
  it('右下(se)ハンドルでグリッドスナップしつつリサイズする', () => {
    const resized = computeResizedRect({
      initial: { x: 10, y: 20, width: 40, height: 10 },
      handle: 'se',
      deltaXMm: 12.4,
      deltaYMm: 5.7,
      page: A4,
      gridMm: 1,
      snapToGrid: true,
      minWidthMm: 3,
      minHeightMm: 2.5,
    });

    expect(resized).toEqual({ x: 10, y: 20, width: 52, height: 16 });
  });

  it('左上(nw)ハンドルで最小寸法を下回らないよう制限する', () => {
    const resized = computeResizedRect({
      initial: { x: 20, y: 20, width: 10, height: 10 },
      handle: 'nw',
      deltaXMm: 20,
      deltaYMm: 20,
      page: A4,
      gridMm: 1,
      snapToGrid: false,
      minWidthMm: 4,
      minHeightMm: 3,
    });

    expect(resized.x).toBe(26);
    expect(resized.width).toBe(4);
    expect(resized.y).toBe(27);
    expect(resized.height).toBe(3);
  });
});

describe('alignSchemaItems', () => {
  it('左揃え・水平均等配置・幅統一を正しく計算する', () => {
    const items = [
      makeItem('a', 10, 10, 20, 8),
      makeItem('b', 35, 30, 30, 8),
      makeItem('c', 90, 50, 20, 8),
    ];
    const selected = new Set(['a', 'b', 'c']);

    const leftAligned = alignSchemaItems(items, selected, 'left', A4);
    expect(leftAligned.map((i) => i.position.x)).toEqual([10, 10, 10]);

    const distributed = alignSchemaItems(items, selected, 'distributeH', A4);
    // span = (90+20) - 10 = 100, widths = 70, gap = 15 => a:10, b:45, c:90
    expect(distributed.map((i) => i.position.x)).toEqual([10, 45, 90]);

    const sameWidth = alignSchemaItems(items, selected, 'sameWidth', A4);
    expect(sameWidth.map((i) => i.width)).toEqual([20, 20, 20]);
  });
});

describe('computeSubtableGhostRects', () => {
  it('1行目プロトタイプから2行目以降のゴースト枠を生成し用紙はみ出しを検出する', () => {
    const items = [makeItem('col_item', 15, 270, 60, 8)];
    const bindings: FieldBinding[] = [
      {
        schemaName: 'col_item',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '明細',
        subtableColumnCode: '品名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];

    const ghosts = computeSubtableGhostRects({
      items,
      bindings,
      pagination: {
        enabled: true,
        subtableCode: '明細',
        rowsPerFirstPage: 4,
        rowsPerContinuationPage: 10,
        rowHeightMm: 10,
        continuationStartYOffsetMm: 0,
      },
      isContinuation: false,
      page: A4,
    });

    // 2行目(y=280), 3行目(y=290 -> 290+8=298 > 297 はみ出し), 4行目(y=300 -> はみ出し)
    expect(ghosts).toHaveLength(3);
    expect(ghosts[0]).toMatchObject({ rowIndex: 2, y: 280, overflowsPage: false });
    expect(ghosts[1]).toMatchObject({ rowIndex: 3, y: 290, overflowsPage: true });
    expect(ghosts[2]).toMatchObject({ rowIndex: 4, y: 300, overflowsPage: true });
  });

  it('続紙が1行のみでもY補正が非ゼロなら1行目のゴースト枠を生成する', () => {
    const items = [makeItem('col_item', 15, 100, 60, 8)];
    const bindings: FieldBinding[] = [
      {
        schemaName: 'col_item',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '明細',
        subtableColumnCode: '品名',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];

    const ghosts = computeSubtableGhostRects({
      items,
      bindings,
      pagination: {
        enabled: true,
        subtableCode: '明細',
        rowsPerFirstPage: 5,
        rowsPerContinuationPage: 1,
        rowHeightMm: 10,
        continuationStartYOffsetMm: -20,
      },
      isContinuation: true,
      page: A4,
    });

    expect(ghosts).toHaveLength(1);
    expect(ghosts[0]).toMatchObject({ rowIndex: 1, y: 80, overflowsPage: false });
  });

  it('追加サブテーブルのrepeaters設定に対しても2行目以降のゴースト枠を生成する', () => {
    const items = [makeItem('note_col', 20, 180, 50, 7)];
    const bindings: FieldBinding[] = [
      {
        schemaName: 'note_col',
        sourceType: 'subtable-column',
        fieldCode: '',
        subtableCode: '備品一覧',
        subtableColumnCode: '名称',
        systemKey: 'pageOfTotal',
        format: createDefaultFieldFormat('text'),
      },
    ];

    const ghosts = computeSubtableGhostRects({
      items,
      bindings,
      pagination: {
        enabled: false,
        subtableCode: '',
        rowsPerFirstPage: 10,
        rowsPerContinuationPage: 15,
        rowHeightMm: 8,
        continuationStartYOffsetMm: 0,
      },
      repeaters: [{ subtableCode: '備品一覧', maxRows: 3, rowHeightMm: 9 }],
      isContinuation: false,
      page: A4,
    });

    expect(ghosts).toHaveLength(2);
    expect(ghosts[0]).toMatchObject({ rowIndex: 2, y: 189, overflowsPage: false });
    expect(ghosts[1]).toMatchObject({ rowIndex: 3, y: 198, overflowsPage: false });
  });
});

describe('rectsIntersect', () => {
  it('交差判定を行う', () => {
    expect(
      rectsIntersect({ x: 0, y: 0, width: 20, height: 20 }, { x: 15, y: 15, width: 10, height: 10 })
    ).toBe(true);
    expect(
      rectsIntersect({ x: 0, y: 0, width: 10, height: 10 }, { x: 12, y: 0, width: 10, height: 10 })
    ).toBe(false);
  });
});
