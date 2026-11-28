/**
 * 配列のうち、指定したIDの要素だけを差し替えた新しい配列を返す
 *
 * 一覧の行(数万件)に immer の `produce` を使うと、1件の更新でも draft の生成と探索が全件に走るため、
 * 通常の配列操作で差し替える。変更しない要素の参照は保つ(`reconcileRevalidated` や、行の memo、
 * レコードをキーにした WeakMap のキャッシュがこの性質を前提にしている)。
 * 何も差し替えなかった場合は元の配列をそのまま返し、下流の再計算を起こさない
 *
 * @param updates ID => 差し替えに使う値
 * @param onUpdated 対象が見つかったIDごとに呼ばれる
 */
export const updateItemsById = <T, U>(
  items: T[],
  updates: ReadonlyMap<string, U>,
  getId: (item: T) => string,
  update: (item: T, payload: U) => T,
  onUpdated?: (id: string) => void
): T[] => {
  let next: T[] | null = null;
  let remaining = updates.size;
  for (let i = 0; i < items.length && remaining > 0; i++) {
    const item = items[i] as T;
    const id = getId(item);
    if (!updates.has(id)) {
      continue;
    }
    remaining--;
    onUpdated?.(id);
    const updated = update(item, updates.get(id) as U);
    if (updated === item) {
      continue;
    }
    next ??= items.slice();
    next[i] = updated;
  }
  return next ?? items;
};
