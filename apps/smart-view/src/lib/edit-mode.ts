import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { type ResolvedTableColumnProps, resolvedEditorColumnsAtom } from '@/desktop/states/plugin';
import type { TableRow } from '@/desktop/static';
import { getRecordFromTableRow } from './cross-app';
import { store } from './store';
import { getRecordId } from './kintone';

export type CurrentEditData = (ResolvedTableColumnProps & {
  field: kintoneAPI.Field | undefined;
  recordId: string;
  changed: boolean;
})[];

export function createCurrentEditData(row: TableRow): CurrentEditData {
  const columns = store.get(resolvedEditorColumnsAtom);
  return columns.map((column) => {
    const record = getRecordFromTableRow({ row, column });
    const field = record?.[column.fieldCode];
    const recordId = record ? getRecordId(record) : getRecordId(row.record);
    return { ...column, field, changed: false, recordId };
  });
}
