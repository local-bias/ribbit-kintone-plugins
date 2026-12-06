export type KintoneFieldOption = {
  label: string;
  index: string;
};

/**
 * kintone の選択肢フィールド設定（`options`）を `index` 昇順にソートした配列として返却します。
 */
export function getSortedOptions<T extends KintoneFieldOption>(options: Record<string, T>): T[] {
  return Object.values(options).sort((a, b) => {
    const aIndex = Number(a.index);
    const bIndex = Number(b.index);
    const aIsNaN = Number.isNaN(aIndex);
    const bIsNaN = Number.isNaN(bIndex);

    if (aIsNaN && bIsNaN) {
      return 0;
    }
    if (aIsNaN) {
      return 1;
    }
    if (bIsNaN) {
      return -1;
    }
    return aIndex - bIndex;
  });
}
