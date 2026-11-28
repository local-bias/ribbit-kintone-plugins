/*

✨+

 */

import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { ResolvedTableColumnProps } from '@/desktop/states/plugin';
import type { TableRow } from '@/desktop/static';

export function getRecordFromTableRow(params: {
  row: TableRow;
  column: ResolvedTableColumnProps;
}): kintoneAPI.RecordData | null {
  const { row, column } = params;
  const { joined } = row;
  const { joinConditionId } = column;
  if (joinConditionId) {
    return joined[joinConditionId] ?? null;
  }
  return row.record;
}
