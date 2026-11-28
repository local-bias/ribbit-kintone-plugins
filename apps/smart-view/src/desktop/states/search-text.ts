import { atom } from '@repo/jotai';
import { observe } from 'jotai-effect';
import type { ChangeEvent } from 'react';
import { URL_SEARCH_PARAMS_TEXT, URL_SYNC_DEBOUNCE_MS } from '@/lib/statics';
import { store } from '@/lib/store';
import { paginationIndexAtom } from './pagination';

export const searchTextAtom = atom(
  new URLSearchParams(location.search).get(URL_SEARCH_PARAMS_TEXT) ?? ''
);

export const handleSearchInputChangeAtom = atom(
  null,
  (_, set, e: ChangeEvent<HTMLInputElement>) => {
    set(searchTextAtom, e.target.value);
    set(paginationIndexAtom, 1);
  }
);

let urlSyncTimerId: number | undefined;

observe((get) => {
  const text = get(searchTextAtom);
  window.clearTimeout(urlSyncTimerId);
  urlSyncTimerId = window.setTimeout(() => {
    const url = new URL(location.href);
    if (!text) {
      url.searchParams.delete(URL_SEARCH_PARAMS_TEXT);
    } else {
      url.searchParams.set(URL_SEARCH_PARAMS_TEXT, text);
    }
    history.replaceState(null, '', url.toString());
  }, URL_SYNC_DEBOUNCE_MS);
}, store);
