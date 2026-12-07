// @vitest-environment happy-dom
import { createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { paginationIndexAtom } from '@/desktop/states/pagination';
import { searchTextAtom } from '@/desktop/states/search-text';
import SearchInput from './search-input';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** React が値の変化を検知できるよう、ネイティブの setter で値を変えて input イベントを送る */
const typeInto = (input: HTMLInputElement, value: string) =>
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('SearchInput', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof createStore>;

  const input = () => container.querySelector('input') as HTMLInputElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    store = createStore();
    act(() => {
      root.render(
        <Provider store={store}>
          <SearchInput />
        </Provider>
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  test('入力のたびに検索語へ反映し、1ページ目に戻す', () => {
    act(() => store.set(paginationIndexAtom, 3));

    typeInto(input(), 'a');

    expect(store.get(searchTextAtom)).toBe('a');
    expect(store.get(paginationIndexAtom)).toBe(1);
  });

  test('日本語入力の変換中も、確定を待たずに入力途中の値で絞り込む', () => {
    act(() => {
      input().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    });
    typeInto(input(), 'けんさく');

    expect(input().value).toBe('けんさく');
    expect(store.get(searchTextAtom)).toBe('けんさく');
  });
});
