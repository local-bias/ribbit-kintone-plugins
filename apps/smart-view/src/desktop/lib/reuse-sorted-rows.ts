import type { TableRow } from '../static';

/** 前回の並べ替えの入力と結果 */
export type SortedRowsResult = { input: TableRow[]; output: TableRow[] };

/** 2つの行で、並び替えのキーとなるフィールドがすべて同じ値か */
const hasSameSortKeys = (a: TableRow, b: TableRow, fieldCodes: string[]): boolean =>
  fieldCodes.every((fieldCode) => {
    const aField = a.record[fieldCode];
    const bField = b.record[fieldCode];
    if (aField === bField) {
      return true;
    }
    return !!aField && !!bField && aField.type === bField.type && aField.value === bField.value;
  });

/**
 * 前回の並べ替えの結果を使い回せる場合に、並べ替え後の一覧を返す。使い回せない場合は null
 *
 * 行の並び(件数・位置)が前回と同じで、差し替わった行の並び替えのキーが変わっていなければ、
 * 比較関数はすべての組で前回と同じ結果を返すため、全件を並べ替え直した結果は前回の結果の
 * 該当する行を差し替えたものと一致する。1行の編集のたびに全件を並べ替えないために使う。
 * 比較関数が、行のうち `fieldCodes` のフィールドの有無・型・値だけで決まることが前提になる。
 * 行が1つも差し替わっていなければ、前回の結果の参照をそのまま返す
 */
export const reuseSortedRows = (
  previous: SortedRowsResult,
  input: TableRow[],
  fieldCodes: string[]
): TableRow[] | null => {
  if (input === previous.input) {
    return previous.output;
  }
  if (input.length !== previous.input.length) {
    return null;
  }
  const replaced = new Map<TableRow, TableRow>();
  for (let i = 0; i < input.length; i++) {
    const before = previous.input[i] as TableRow;
    const after = input[i] as TableRow;
    if (before === after) {
      continue;
    }
    if (!hasSameSortKeys(before, after, fieldCodes)) {
      return null;
    }
    replaced.set(before, after);
  }
  if (!replaced.size) {
    return previous.output;
  }
  return previous.output.map((row) => replaced.get(row) ?? row);
};
