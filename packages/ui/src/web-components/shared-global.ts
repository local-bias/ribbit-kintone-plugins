// ─── Page-global shared state ──────────────────────────────────
//
// モジュールのトップレベル変数はバンドルごとに別物になる。ページに複数のコピーが
// 載ると、`body` のスクロールロックのような「ページに1つしかない資源」を各コピーが
// 自分だけの帳簿で管理し、互いの後始末を踏み潰す。
//
// ページ全体で1つであるべき状態は `globalThis` に `Symbol.for()` の鍵で置く。
// `Symbol.for()` はレルム内で共有されるので、どのコピーからも同じ鍵に届く。
//
// 鍵の名前はコピー間の *プロトコル* であり、一度出したら形を変えない。
// 広げるときはフィールドの追加だけにし、末尾の `@<n>` は上げない — 上げると旧版と新版が
// 別々の帳簿を持ち、スクロールロックの踏み合いのような壊れ方がコピー間で再発する。

const NAMESPACE = '@konomi-app/ui';

/**
 * ページ全体で共有されるオブジェクトを返す。まだ無ければ `init()` で作って置く。
 * 返したオブジェクトの中身を書き換えるのは呼び出し側の責務 (共有そのものが目的のため)。
 */
export function getShared<T extends object>(name: string, init: () => T): T {
  const key = Symbol.for(`${NAMESPACE}:${name}`);
  const store = globalThis as unknown as Record<symbol, T | undefined>;
  const existing = store[key];
  if (existing) return existing;

  const created = init();
  // 列挙されないようにしておく (globalThis を走査するコードに混ざらないため)。
  Object.defineProperty(globalThis, key, {
    value: created,
    configurable: true,
    enumerable: false,
    writable: false,
  });
  return created;
}

/** テスト用: 共有状態を捨てて、次の `getShared()` で作り直させる。 */
export function resetShared(name: string): void {
  delete (globalThis as unknown as Record<symbol, unknown>)[Symbol.for(`${NAMESPACE}:${name}`)];
}
