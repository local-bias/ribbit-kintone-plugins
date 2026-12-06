import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { fieldPropertiesAtom, propertiesReadyAtom } from './kintone';
import { paginationIndexAtom } from './pagination';
import { resolvedTableColumnsAtom } from './plugin';
import { type Sorting, sortingAtom } from './sorting';

export type HeaderCell = {
  fieldCode: string;
  label: string;
  width: number;
  property: kintoneAPI.FieldProperty | null;
  isExternalAppField: boolean;
  /**
   * 結合先アプリのフィールドの場合の結合条件ID。
   * 自アプリのフィールドの場合は undefined。
   */
  joinConditionId?: string;
};

export const headerCellsAtom = atom<HeaderCell[]>((get) => {
  const tableColumns = get(resolvedTableColumnsAtom);
  const propertiesReady = get(propertiesReadyAtom);

  if (!propertiesReady) {
    return tableColumns.map((field) => ({
      fieldCode: field.fieldCode,
      label: field.fieldCode,
      width: field.width,
      property: null,
      isExternalAppField: false,
      joinConditionId: field.joinConditionId || undefined,
    }));
  }

  const cells = tableColumns.map<HeaderCell>(
    ({
      appId,
      fieldCode,
      width,
      joinConditionId,
      displayName,
      subtableField,
      isMultipleJoinRows,
    }) => {
      const isExternalAppField = !!joinConditionId;
      const joinId = joinConditionId || undefined;
      if (subtableField) {
        return {
          fieldCode,
          label: displayName || `${subtableField.subtableLabel} / ${subtableField.fieldLabel}`,
          width,
          property: null,
          isExternalAppField,
          joinConditionId: joinId,
        };
      }
      const properties = get(fieldPropertiesAtom(appId));
      const found = Object.values(properties).find((property) => property.code === fieldCode);

      if (found) {
        return {
          fieldCode,
          label: displayName || found.label,
          width,
          // 1:n の複数行展開が有効な結合先列はサブテーブル展開列と同様にソート対象外にする
          property: isMultipleJoinRows ? null : found,
          isExternalAppField,
          joinConditionId: joinId,
        };
      }
      return {
        fieldCode,
        label: displayName || fieldCode,
        width,
        property: null,
        isExternalAppField,
        joinConditionId: joinId,
      };
    }
  );

  return cells;
});

export const handleHeaderCellClickAtom = atom(
  null,
  (_, set, cell: Pick<HeaderCell, 'label' | 'property' | 'joinConditionId'>) => {
    const { label, property, joinConditionId } = cell;

    set(paginationIndexAtom, 1);
    set(sortingAtom, (_sorting) => {
      const fieldCode = property?.code || label;

      // 同一の結合条件・フィールドを再度クリックした場合のみ昇順・降順を切り替える
      const isSameColumn =
        _sorting.field === fieldCode && _sorting.joinConditionId === joinConditionId;

      const order = (
        isSameColumn ? (_sorting.order === 'desc' ? 'asc' : 'desc') : 'desc'
      ) as Sorting['order'];

      return { field: fieldCode, order, joinConditionId };
    });
  }
);
