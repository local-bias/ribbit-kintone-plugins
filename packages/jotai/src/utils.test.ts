import { atom, createStore } from 'jotai';
import { describe, expect, it } from 'vitest';
import { loadable } from './utils';

describe('loadable', () => {
  it('同期 atom は即座に hasData を返し、同一 atom に対して同じ derivedAtom をキャッシュする', () => {
    const store = createStore();
    const countAtom = atom(42);
    const l1 = loadable(countAtom);
    const l2 = loadable(countAtom);

    expect(l1).toBe(l2);
    expect(store.get(l1)).toEqual({ state: 'hasData', data: 42 });
  });

  it('同期的に例外を投げる atom は hasError を返す', () => {
    const store = createStore();
    const boom = new Error('sync error');
    const failingAtom = atom(() => {
      throw boom;
    });

    expect(store.get(loadable(failingAtom))).toEqual({ state: 'hasError', error: boom });
  });

  it('非同期 atom の解決前後で loading → hasData へ遷移し、購読リスナーへ通知する', async () => {
    const store = createStore();
    let resolvePromise!: (v: string) => void;
    const promise = new Promise<string>((resolve) => {
      resolvePromise = resolve;
    });
    const asyncAtom = atom(() => promise);
    const loadableAtom = loadable(asyncAtom);

    const states: string[] = [];
    const unsub = store.sub(loadableAtom, () => {
      states.push(store.get(loadableAtom).state);
    });

    expect(store.get(loadableAtom)).toEqual({ state: 'loading' });

    resolvePromise('resolved-value');
    await promise;
    await Promise.resolve();

    expect(store.get(loadableAtom)).toEqual({ state: 'hasData', data: 'resolved-value' });
    expect(states).toContain('hasData');
    unsub();
  });

  it('非同期 atom が reject された場合は loading → hasError へ遷移する', async () => {
    const store = createStore();
    const failure = new Error('async failure');
    let rejectPromise!: (e: unknown) => void;
    const promise = new Promise<string>((_, reject) => {
      rejectPromise = reject;
    });
    const asyncAtom = atom(() => promise);
    const loadableAtom = loadable(asyncAtom);

    const unsub = store.sub(loadableAtom, () => {});
    expect(store.get(loadableAtom)).toEqual({ state: 'loading' });

    rejectPromise(failure);
    await promise.catch(() => {});
    await Promise.resolve();

    expect(store.get(loadableAtom)).toEqual({ state: 'hasError', error: failure });
    unsub();
  });

  it('購読開始（onMount）より前に Promise が解決しても loading のまま固まらず hasData へ遷移する', async () => {
    const store = createStore();
    const asyncAtom = atom(async () => 'already-resolved');
    const loadableAtom = loadable(asyncAtom);

    // React の render フェーズ相当: 購読前に一度読み取る
    expect(store.get(loadableAtom)).toEqual({ state: 'loading' });

    // useEffect 実行前にマイクロタスクで Promise が解決する状況を再現
    await Promise.resolve();
    await Promise.resolve();

    // React の useEffect 相当: 解決後に購読を開始する
    const notified: string[] = [];
    const unsub = store.sub(loadableAtom, () => {
      notified.push(store.get(loadableAtom).state);
    });

    expect(store.get(loadableAtom)).toEqual({ state: 'hasData', data: 'already-resolved' });
    expect(notified).toEqual(['hasData']);
    unsub();
  });

  it('購読開始（onMount）より前に Promise が reject されても hasError へ遷移する', async () => {
    const store = createStore();
    const boom = new Error('early-reject');
    const asyncAtom = atom(async () => {
      throw boom;
    });
    const loadableAtom = loadable(asyncAtom);

    expect(store.get(loadableAtom)).toEqual({ state: 'loading' });

    await Promise.resolve();
    await Promise.resolve();

    const unsub = store.sub(loadableAtom, () => {});
    expect(store.get(loadableAtom)).toEqual({ state: 'hasError', error: boom });
    unsub();
  });
});
