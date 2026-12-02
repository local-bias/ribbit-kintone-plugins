/*

✨+

 */

import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { ResolvedTableColumnProps } from '@/desktop/states/plugin';
import type { TableRow } from '@/desktop/static';

export function getRecordsFromTableRow(params: {
  row: TableRow;
  column: ResolvedTableColumnProps;
}): kintoneAPI.RecordData[] {
  const { row, column } = params;
  const { joined } = row;
  const { joinConditionId } = column;
  if (joinConditionId) {
    return joined[joinConditionId] ?? [];
  }
  return [row.record];
}

export function getRecordFromTableRow(params: {
  row: TableRow;
  column: ResolvedTableColumnProps;
  joinedIndex?: number;
}): kintoneAPI.RecordData | null {
  const { row, column, joinedIndex = 0 } = params;
  const { joined } = row;
  const { joinConditionId } = column;
  if (joinConditionId) {
    return joined[joinConditionId]?.[joinedIndex] ?? null;
  }
  return row.record;
}
