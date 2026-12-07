// @vitest-environment happy-dom
import { getYuruChara, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { createStore, Provider } from 'jotai';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pluginConditionAtom, viewTypeAtom } from '@/desktop/states/plugin';
import { allTableRowsAtom, areAllRecordsReadyAtom } from '@/desktop/states/records';
import { searchTextAtom } from '@/desktop/states/search-text';
import type { TableRow } from '@/desktop/static';
import { getNewCondition } from '@/lib/plugin';
import View from '.';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** 表示の種類ごとの、マウントされた回数 */
const mounts = vi.hoisted(() => ({ table: 0, card: 0 }));

vi.mock('../table', () => ({
  default: () => {
    useEffect(() => {
      mounts.table++;
    }, []);
    return <table data-testid='table' />;
  },
}));
vi.mock('../view-card', () => ({
  default: () => {
    useEffect(() => {
      mounts.card++;
    }, []);
    return <div data-testid='card' />;
  },
}));
vi.mock('./empty', () => ({ default: () => <div data-testid='empty' /> }));
vi.mock('./search-prompt', () => ({
  default: ({ reason }: { reason: string }) => (
    <div data-testid='search-prompt' data-reason={reason} />
  ),
}));

const buildRow = (id: string, title: string): TableRow => ({
  record: {
    $id: { type: '__ID__', value: id },
    title: { type: 'SINGLE_LINE_TEXT', value: title },
  } as kintoneAPI.RecordData,
  __quickSearch: getYuruChara(title),
  joined: {},
});

describe('View: 絞り込みの結果が0件のとき', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof createStore>;

  const byTestId = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  /** 要素自身か祖先が display: none で隠されているか */
  const isHidden = (element: HTMLElement | null) => {
    for (let current = element; current; current = current.parentElement) {
      if (current.style.display === 'none') {
        return true;
      }
    }
    return false;
  };

  beforeEach(() => {
    mounts.table = 0;
    mounts.card = 0;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    store = createStore();
    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      viewFields: [],
      extractedInputs: [],
      joinConditions: [],
    });
    store.set(allTableRowsAtom, [buildRow('1', 'apple')]);
    store.set(areAllRecordsReadyAtom('1'), true);
    act(() => {
      root.render(
        <Provider store={store}>
          <View />
        </Provider>
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('表を破棄せずに隠し、0件でなくなると同じ表を表示し直す', () => {
    expect(isHidden(byTestId('table'))).toBe(false);
    expect(byTestId('empty')).toBeNull();

    act(() => store.set(searchTextAtom, 'orange'));

    expect(byTestId('empty')).not.toBeNull();
    expect(byTestId('table')).not.toBeNull();
    expect(isHidden(byTestId('table'))).toBe(true);

    act(() => store.set(searchTextAtom, 'app'));

    expect(byTestId('empty')).toBeNull();
    expect(isHidden(byTestId('table'))).toBe(false);
    expect(mounts.table).toBe(1);
  });

  test('カード表示も、0件のときに破棄せずに隠す', () => {
    act(() => store.set(viewTypeAtom, 'card'));
    expect(mounts.card).toBe(1);

    act(() => store.set(searchTextAtom, 'orange'));
    expect(isHidden(byTestId('card'))).toBe(true);
    expect(byTestId('empty')).not.toBeNull();

    act(() => store.set(searchTextAtom, ''));
    expect(isHidden(byTestId('card'))).toBe(false);
    expect(mounts.card).toBe(1);
  });
});

describe('View: 検索条件が入力されるまでレコードを表示しない設定', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof createStore>;

  const byTestId = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const isHidden = (element: HTMLElement | null) => {
    for (let current = element; current; current = current.parentElement) {
      if (current.style.display === 'none') {
        return true;
      }
    }
    return false;
  };

  const render = (params: { areAllRecordsReady: boolean }) => {
    mounts.table = 0;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    store = createStore();
    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      viewFields: [],
      extractedInputs: [],
      joinConditions: [],
      isHiddenUntilSearched: true,
    });
    store.set(allTableRowsAtom, [buildRow('1', 'apple')]);
    store.set(areAllRecordsReadyAtom('1'), params.areAllRecordsReady);
    act(() => {
      root.render(
        <Provider store={store}>
          <View />
        </Provider>
      );
    });
  };

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('未入力の間は検索を促す表示にし、入力すると同じ表を表示する', () => {
    render({ areAllRecordsReady: true });

    expect(byTestId('search-prompt')?.dataset.reason).toBe('input');
    expect(byTestId('empty')).toBeNull();
    expect(isHidden(byTestId('table'))).toBe(true);

    act(() => store.set(searchTextAtom, 'app'));

    expect(byTestId('search-prompt')).toBeNull();
    expect(isHidden(byTestId('table'))).toBe(false);

    act(() => store.set(searchTextAtom, 'orange'));

    expect(byTestId('search-prompt')).toBeNull();
    expect(byTestId('empty')).not.toBeNull();

    act(() => store.set(searchTextAtom, ''));

    expect(byTestId('search-prompt')).not.toBeNull();
    expect(byTestId('empty')).toBeNull();
    expect(isHidden(byTestId('table'))).toBe(true);
    expect(mounts.table).toBe(1);
  });

  test('レコードの取得中でも、未入力の間は表を表示しない', () => {
    render({ areAllRecordsReady: false });

    expect(byTestId('search-prompt')).not.toBeNull();
    expect(isHidden(byTestId('table'))).toBe(true);
  });
});
