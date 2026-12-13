import { type Atom, atom } from 'jotai';

export type Loadable<Value> =
  | { state: 'loading' }
  | { state: 'hasError'; error: unknown }
  | { state: 'hasData'; data: Awaited<Value> };

const LOADING: Loadable<never> = { state: 'loading' };
const loadableCache = new WeakMap<Atom<unknown>, Atom<Loadable<unknown>>>();

function isPromiseLike<T>(value: unknown): value is PromiseLike<T> {
  return (
    (typeof value === 'object' || typeof value === 'function') &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * Jotai v2 の `loadable` 互換ヘルパー（Jotai v3 で `jotai/utils` から削除されたため提供）。
 * 非同期 atom を Suspense させずに `{ state: 'loading' | 'hasData' | 'hasError' }` として購読する。
 */
export function loadable<Value>(anAtom: Atom<Value>): Atom<Loadable<Value>> {
  const cached = loadableCache.get(anAtom);
  if (cached) {
    return cached as Atom<Loadable<Value>>;
  }

  const refreshAtom = atom(0);
  const promiseStates = new WeakMap<PromiseLike<unknown>, Loadable<unknown>>();
  const listeners = new Set<(version: number) => void>();
  let settlementVersion = 0;

  refreshAtom.onMount = (set) => {
    const sync = (version: number) => set((prev) => (prev === version ? prev : version));
    listeners.add(sync);
    // render 中の読み取りと useEffect の購読開始の間に解決していた場合も即座に同期する
    sync(settlementVersion);
    return () => {
      listeners.delete(sync);
    };
  };

  const derivedAtom = atom<Loadable<Value>>((get) => {
    get(refreshAtom);
    let value: Value;
    try {
      value = get(anAtom);
    } catch (error) {
      return { state: 'hasError', error };
    }

    if (!isPromiseLike<Awaited<Value>>(value)) {
      return { state: 'hasData', data: value as Awaited<Value> };
    }

    const existing = promiseStates.get(value);
    if (existing) {
      return existing as Loadable<Value>;
    }

    promiseStates.set(value, LOADING);
    let syncing = true;
    const settle = (next: Loadable<unknown>) => {
      promiseStates.set(value, next);
      settlementVersion += 1;
      if (syncing) {
        return;
      }
      for (const listener of listeners) {
        listener(settlementVersion);
      }
    };
    value.then(
      (data) => settle({ state: 'hasData', data }),
      (error) => settle({ state: 'hasError', error })
    );
    syncing = false;

    return (promiseStates.get(value) ?? LOADING) as Loadable<Value>;
  });

  loadableCache.set(anAtom, derivedAtom);
  return derivedAtom;
}
