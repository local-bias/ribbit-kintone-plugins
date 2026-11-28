import styled from '@emotion/styled';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Skeleton } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { type MouseEvent, memo, Suspense, useDeferredValue, useRef } from 'react';
import { smartViewEdition } from '#edition';
import { smartViewDesktopEdition } from '#edition-desktop';
import { formatAttrAtom } from '@/desktop/states/format-styles';
import { loadingAtom } from '@/desktop/states/ui';
import type { TableRow } from '@/desktop/static';
import { getRecordFromTableRow } from '@/lib/cross-app';
import { isProd } from '@/lib/global';
import { getRecordId } from '@/lib/kintone';
import {
  isActionCellShownAtom,
  type ResolvedTableColumnProps,
  resolvedTableColumnsAtom,
} from '../../../states/plugin';
import { areAllCurrentAppRecordsReadyAtom, displayingTableRowsAtom } from '../../../states/records';
import { DocumentIcon } from '../../ui/document-icon';
import TableCell from './cell';
import { getValueCellAttributes } from './cell-attributes';
import TableCellDetailsLink from './cell-details-link';
import { MyTableBody } from './layout';

const {
  TableActionPlaceholderIcon,
  TableCellActions,
  handleCellDoubleClickAtom,
  isRecordUpdatedAtom,
} = smartViewDesktopEdition;

const ActionsCellContainer = styled.td`
  position: sticky;
  right: 0%;
  border-left: 1px solid var(--ribbit-svp-table-border-color, #0002);
  z-index: 2;
  padding: var(--ribbit-svp-table-action-cell-padding, 8px 10px) !important;
  @media (max-width: 600px) {
    padding: var(--ribbit-svp-table-action-cell-padding-mobile, 8px 5px) !important;
  }
`;

const getColumnField = (
  record: kintoneAPI.RecordData | null,
  column: ResolvedTableColumnProps,
  rowIndex: number
): kintoneAPI.Field | undefined => {
  if (!record) {
    return undefined;
  }
  if (!column.subtableField) {
    return record[column.fieldCode];
  }
  const subtable = record[column.subtableField.subtableCode];
  if (subtable?.type !== 'SUBTABLE') {
    return undefined;
  }
  return subtable.value[rowIndex]?.value[column.fieldCode];
};

const getSubtableRowCount = (
  record: kintoneAPI.RecordData | null,
  column: ResolvedTableColumnProps
): number => {
  if (!record || !column.subtableField) {
    return 1;
  }
  const subtable = record[column.subtableField.subtableCode];
  return subtable?.type === 'SUBTABLE' ? subtable.value.length : 0;
};

/**
 * 1レコード分の行
 *
 * 検索のたびに表示中の全行が描画し直されないよう `memo` する。props は行(参照)とゼブラの偶奇だけのため、
 * 一覧の更新処理が変更しない行の参照を保っている限り、表示が変わらない行は描画し直されない
 * (位置そのものを渡すと、絞り込みで位置がずれただけの行も描画し直される)。
 * 行内で読む atom(列の設定・書式・更新のハイライト)は行ごとに購読しているため、`memo` しても反映される
 */
const RecordTableBodyRow = memo(function RecordTableBodyRow(props: {
  tableRow: TableRow;
  zebra: 'odd' | 'even';
}) {
  const { tableRow, zebra } = props;
  const recordId = getRecordId(tableRow.record);
  const columns = useAtomValue(resolvedTableColumnsAtom);
  const isUpdated = useAtomValue(isRecordUpdatedAtom(recordId));
  const isActionCellShown = useAtomValue(isActionCellShownAtom);
  const formatAttr = useAtomValue(formatAttrAtom(recordId));

  // 1レコード分の各列の record(参照先テーブル行)と、サブテーブルの行数を集計する。
  // 多くのレコードでサブテーブルは無いため、追加コストは最小限に抑える。
  let maxSubtableRows = 1;
  let hasSubtableColumn = false;
  const columnRecords = columns.map((column) => {
    const record = getRecordFromTableRow({ row: tableRow, column });
    if (!column.subtableField) {
      return { column, record, subtableRows: 1 };
    }
    hasSubtableColumn = true;
    const rows = getSubtableRowCount(record, column);
    if (rows > maxSubtableRows) {
      maxSubtableRows = rows;
    }
    return { column, record, subtableRows: rows };
  });

  const isExpanded = hasSubtableColumn && maxSubtableRows > 1;
  const spanStyle = isExpanded ? ({ gridRow: `span ${maxSubtableRows}` } as const) : undefined;

  const rowProps = {
    'data-record-group': recordId,
    'data-updated': isUpdated,
    'data-record-zebra': zebra,
    ...(formatAttr ? { 'data-format': formatAttr } : {}),
  } as const;

  const firstRow = (
    <tr key='row-0' data-record-id={recordId} {...rowProps}>
      <td data-col-index='0' style={spanStyle}>
        <TableCellDetailsLink recordId={recordId} />
      </td>
      {columnRecords.map(({ column, record }, index) => {
        const { id, fieldCode, width, appId } = column;
        const field = getColumnField(record, column, 0);
        const isSubtableField = !!column.subtableField;
        // サブテーブル列はサブ行(2 行目以降)が同列に並ぶため、grid-column を明示する。
        // それ以外の列は maxSubtableRows 分だけ縦に span させる。
        const cellStyle = isSubtableField
          ? ({ gridColumn: String(index + 2) } as const)
          : spanStyle;

        if (!field) {
          return (
            <td key={id} data-field-code={fieldCode} data-col-index={index + 1} style={cellStyle}>
              {!isSubtableField && !isProd ? '⚠' : ''}
            </td>
          );
        }
        return (
          <td
            key={id}
            data-field-code={fieldCode}
            data-col-index={index + 1}
            style={cellStyle}
            {...getValueCellAttributes({ width, fieldType: field.type })}
          >
            <TableCell col={column} code={fieldCode} field={field} appId={appId} />
          </td>
        );
      })}
      {isActionCellShown && (
        <ActionsCellContainer style={spanStyle}>
          <TableCellActions tableRow={tableRow} />
        </ActionsCellContainer>
      )}
    </tr>
  );

  if (!isExpanded) {
    return firstRow;
  }

  const subsequentRows = Array.from({ length: maxSubtableRows - 1 }, (_, i) => {
    const rowIndex = i + 1;
    return (
      <tr key={`row-${rowIndex}`} {...rowProps}>
        {columnRecords.map(({ column, record, subtableRows }, index) => {
          if (!column.subtableField) {
            return null;
          }
          const { id, fieldCode, width, appId } = column;
          const gridColumnStyle = { gridColumn: String(index + 2) } as const;
          if (rowIndex >= subtableRows) {
            return (
              <td
                key={`${id}-${rowIndex}`}
                data-field-code={fieldCode}
                data-col-index={index + 1}
                data-empty=''
                style={gridColumnStyle}
              />
            );
          }
          const field = getColumnField(record, column, rowIndex);
          if (!field) {
            return (
              <td
                key={`${id}-${rowIndex}`}
                data-field-code={fieldCode}
                data-col-index={index + 1}
                data-empty=''
                style={gridColumnStyle}
              />
            );
          }
          return (
            <td
              key={`${id}-${rowIndex}`}
              data-field-code={fieldCode}
              data-col-index={index + 1}
              style={gridColumnStyle}
              {...getValueCellAttributes({ width, fieldType: field.type })}
            >
              <TableCell col={column} code={fieldCode} field={field} appId={appId} />
            </td>
          );
        })}
      </tr>
    );
  });

  return (
    <>
      {firstRow}
      {subsequentRows}
    </>
  );
});

function RecordTableBodyComponent() {
  const records = useAtomValue(displayingTableRowsAtom);
  // 新しい行の描画を中断可能な優先度の低い描画にし、入力欄の更新を先に終える。
  // 古い値での緊急描画は、行を memo しているためほぼ空振りになる
  // (絞り込み自体は検索語を設定した時点で同期的に計算されるため、これでは遅延しない)
  const deferredRecords = useDeferredValue(records);

  return (
    <>
      {deferredRecords.map((tableRow, index) => (
        <RecordTableBodyRow
          key={getRecordId(tableRow.record)}
          tableRow={tableRow}
          zebra={index % 2 === 0 ? 'odd' : 'even'}
        />
      ))}
    </>
  );
}

function RecordTableBodyPlaceholder() {
  const isFetchComplete = useAtomValue(areAllCurrentAppRecordsReadyAtom);
  const loading = useAtomValue(loadingAtom);
  const columns = useAtomValue(resolvedTableColumnsAtom);
  const showActionCell = useAtomValue(isActionCellShownAtom);
  const skeletonCellKeys = columns.length
    ? columns.map((field) => field.id)
    : [
        'placeholder-1',
        'placeholder-2',
        'placeholder-3',
        'placeholder-4',
        'placeholder-5',
        'placeholder-6',
      ];

  if (!loading || isFetchComplete) {
    return null;
  }

  const skeletonCells = skeletonCellKeys.map((key, index) => (
    <td key={key} data-col-index={index + 1}>
      <Skeleton variant='text' />
    </td>
  ));

  return (
    <tr>
      <td
        data-col-index='0'
        title='キャッシュは進行中です。まだ条件に一致するレコードが存在する可能性があります。'
      >
        <span>
          <DocumentIcon />
        </span>
      </td>
      {skeletonCells}
      {showActionCell && (
        <td>
          <TableActionPlaceholderIcon />
        </td>
      )}
    </tr>
  );
}

/**
 * セルのダブルクリックを tbody で一括して受け取る(イベント委譲)
 *
 * セルごとにハンドラを生成しないことで、検索のたびに発生する行の再レンダリングのコストを抑える。
 * 対象のレコード・列は DOM の data 属性から特定する
 */
function useCellDoubleClickHandler() {
  const onCellDoubleClick = useSetAtom(handleCellDoubleClickAtom);

  return async (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    // サブテーブル等、セル内に入れ子になった<td>は data-col-index を持たないため除外される
    const cell = event.target.closest<HTMLElement>('td[data-col-index]');
    const recordId = cell?.closest<HTMLElement>('tr[data-record-id]')?.dataset.recordId;
    // data-col-index は詳細リンク列を 0 とした列位置のため、表示列のインデックスは 1 を引いた値になる
    const columnIndex = Number(cell?.dataset.colIndex) - 1;
    if (!cell || !recordId || !event.currentTarget.contains(cell) || !(columnIndex >= 0)) {
      return;
    }
    const opened = await onCellDoubleClick({ recordId, columnIndex, anchorEl: cell });
    if (opened) {
      // ダブルクリックによる単語選択のハイライトが編集画面の背後に残らないよう解除する。
      // 編集できないセルでは、従来どおりダブルクリックでのテキスト選択を妨げない
      window.getSelection()?.removeAllRanges();
    }
  };
}

const HOVERED_ATTRIBUTE = 'data-record-hovered';

/** 同じレコードの<tr>(サブテーブル展開モードでは連続する複数の<tr>)を返す */
const getRecordRows = (row: HTMLElement): HTMLElement[] => {
  const group = row.dataset.recordGroup;
  const rows = [row];
  for (let prev = row.previousElementSibling; prev instanceof HTMLElement; ) {
    if (prev.dataset.recordGroup !== group) {
      break;
    }
    rows.unshift(prev);
    prev = prev.previousElementSibling;
  }
  for (let next = row.nextElementSibling; next instanceof HTMLElement; ) {
    if (next.dataset.recordGroup !== group) {
      break;
    }
    rows.push(next);
    next = next.nextElementSibling;
  }
  return rows;
};

/**
 * 行のホバー表示を tbody で一括して扱う(イベント委譲)
 *
 * サブテーブル展開モードでは1レコードが複数の<tr>になるため、同じレコードの<tr>全体に
 * data-record-hovered を付け外しする。React の状態を使わずに DOM の属性を直接操作し、
 * マウスが行をまたぐたびに行が描画し直されないようにする
 */
function useRecordHoverHandlers() {
  const hoveredRowsRef = useRef<HTMLElement[]>([]);

  const clearHovered = () => {
    for (const row of hoveredRowsRef.current) {
      row.removeAttribute(HOVERED_ATTRIBUTE);
    }
    hoveredRowsRef.current = [];
  };

  const onMouseOver = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    // サブテーブル等、セル内に入れ子になった<tr>は data-record-group を持たないため除外される
    const row = event.target.closest<HTMLElement>('tr[data-record-group]');
    if (row?.hasAttribute(HOVERED_ATTRIBUTE)) {
      return;
    }
    clearHovered();
    if (!row || !event.currentTarget.contains(row)) {
      return;
    }
    const rows = getRecordRows(row);
    for (const recordRow of rows) {
      recordRow.setAttribute(HOVERED_ATTRIBUTE, '');
    }
    hoveredRowsRef.current = rows;
  };

  return { onMouseOver, onMouseLeave: clearHovered };
}

export default function RecordTableBody() {
  const onDoubleClick = useCellDoubleClickHandler();
  const { onMouseOver, onMouseLeave } = useRecordHoverHandlers();

  return (
    <MyTableBody
      onDoubleClick={smartViewEdition.features.edit ? onDoubleClick : undefined}
      onMouseOver={onMouseOver}
      onMouseLeave={onMouseLeave}
    >
      <Suspense fallback={null}>
        <RecordTableBodyComponent />
      </Suspense>
      <RecordTableBodyPlaceholder />
    </MyTableBody>
  );
}
