import type { kintoneAPI } from '@konomi-app/kintone-utilities';

export type KintoneFieldOption = {
  label: string;
  index: string | number;
};

const compareByIndex = (a: { index: string | number }, b: { index: string | number }): number => {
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
};

/**
 * `index` プロパティを持つ kintone メタデータ（一覧・ステータス・選択肢等）を `index` 昇順にソートした新配列を返却します。
 */
export function sortByIndex<T extends { index: string | number }>(
  items: readonly T[] | Record<string, T>
): T[] {
  const list = Array.isArray(items) ? [...items] : Object.values(items);
  return list.sort(compareByIndex);
}

/**
 * kintone の選択肢フィールド設定（`options`）を `index` 昇順にソートした配列として返却します。
 */
export function getSortedOptions<T extends KintoneFieldOption>(options: Record<string, T>): T[] {
  return sortByIndex(options);
}

type EventMutableField = kintoneAPI.Field & {
  disabled?: boolean;
  error?: string | null;
  lookup?: boolean | 'CLEAR';
};

/**
 * kintone イベントレコードのフィールドに対して `disabled` を安全に設定する。
 * `field` が `undefined` の場合は何もしない。
 */
export function setFieldDisabled(field: kintoneAPI.Field | undefined, disabled: boolean): void {
  if (!field) {
    return;
  }
  (field as EventMutableField).disabled = disabled;
}

/**
 * kintone イベントレコードのフィールドに対して `error` を安全に設定する。
 * `field` が `undefined` の場合は何もしない。
 */
export function setFieldError(field: kintoneAPI.Field | undefined, error: string | null): void {
  if (!field) {
    return;
  }
  (field as EventMutableField).error = error;
}

/**
 * kintone イベントレコードのルックアップフィールドに対して `lookup` を安全に設定する。
 * `field` が `undefined` の場合は何もしない。
 */
export function setFieldLookup(
  field: kintoneAPI.Field | undefined,
  lookup: boolean | 'CLEAR'
): void {
  if (!field) {
    return;
  }
  (field as EventMutableField).lookup = lookup;
}
