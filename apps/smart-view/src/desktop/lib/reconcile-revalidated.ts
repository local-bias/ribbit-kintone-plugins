type ReconcileParams<T> = {
  /** 再検証を始めた時点で表示していた一覧(キャッシュから表示した一覧) */
  base: readonly T[];
  /** 再検証が終わった時点で表示している一覧。再検証中の編集・削除・新規追加を含む */
  current: readonly T[];
  /** 再検証の結果(サーバーと同期した一覧) */
  revalidated: readonly T[];
  getId: (item: T) => string;
};

/**
 * キャッシュの再検証結果に、再検証中に一覧へ反映した変更を重ねる
 *
 * 再検証の結果は、再検証を始めた時点のキャッシュにサーバーの差分を適用したもので、その間に
 * この画面で行った編集・削除・新規追加は含まれないことがある。結果で一覧を置き換えると、
 * サーバーには保存済みの変更が、再読み込みするまで一覧から消えてしまう。
 *
 * 行が変更されたかは参照の一致で判定する。一覧の更新処理はいずれも、変更しない行の参照を保持する
 *
 * - 再検証中に変更した行: 一覧の行を使う(保存後にサーバーから取得し直した値を含む)
 * - 再検証中に削除した行: 結果に含まれていても除外する
 * - 再検証中に追加した行: 新規追加と同様に先頭に置く
 */
export const reconcileRevalidated = <T>(params: ReconcileParams<T>): T[] => {
  const { base, current, revalidated, getId } = params;
  if (current === base) {
    return [...revalidated];
  }

  const baseById = new Map(base.map((item) => [getId(item), item]));
  const currentById = new Map(current.map((item) => [getId(item), item]));
  const revalidatedIds = new Set<string>();

  const reconciled: T[] = [];
  for (const item of revalidated) {
    const id = getId(item);
    revalidatedIds.add(id);
    const currentItem = currentById.get(id);
    if (!currentItem) {
      // 再検証の間に他のユーザーが追加した行は、この画面では削除していないため残す
      if (!baseById.has(id)) {
        reconciled.push(item);
      }
      continue;
    }
    reconciled.push(currentItem === baseById.get(id) ? item : currentItem);
  }

  const added = current.filter((item) => {
    const id = getId(item);
    return !baseById.has(id) && !revalidatedIds.has(id);
  });

  return added.length ? [...added, ...reconciled] : reconciled;
};
