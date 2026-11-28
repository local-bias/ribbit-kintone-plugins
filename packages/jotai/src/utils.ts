// jotai/utils をre-export(複数インスタンス防止のため、
// アプリは 'jotai/utils' を直接importせず @repo/jotai/utils を経由する)
import { type Atom, atom } from 'jotai';

export * from 'jotai/utils';
export { atomFamily } from 'jotai-family';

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
  const listeners = new Set<() => void>();

  refreshAtom.onMount = (set) => {
    const bump = () => set((c) => c + 1);
    listeners.add(bump);
    return () => {
      listeners.delete(bump);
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
    value.then(
      (data) => {
        promiseStates.set(value, { state: 'hasData', data });
        for (const listener of listeners) {
          listener();
        }
      },
      (error) => {
        promiseStates.set(value, { state: 'hasError', error });
        for (const listener of listeners) {
          listener();
        }
      }
    );

    return LOADING;
  });

  loadableCache.set(anAtom, derivedAtom);
  return derivedAtom;
}
