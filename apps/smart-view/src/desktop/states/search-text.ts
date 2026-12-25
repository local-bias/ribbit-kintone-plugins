import { atom } from 'jotai';
import { observe } from 'jotai-effect';
import type { ChangeEvent } from 'react';
import { URL_SEARCH_PARAMS_TEXT, URL_SYNC_DEBOUNCE_MS } from '@/lib/constants';
import { store } from '@/lib/store';
import { paginationIndexAtom } from './pagination';

const getInitialSearchText = (): string => {
  if (typeof location === 'undefined') {
    return '';
  }
  return new URLSearchParams(location.search).get(URL_SEARCH_PARAMS_TEXT) ?? '';
};

export const searchTextAtom = atom(getInitialSearchText());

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
  if (typeof window === 'undefined') {
    return;
  }
  window.clearTimeout(urlSyncTimerId);
  urlSyncTimerId = undefined;
  if (typeof location === 'undefined' || typeof history === 'undefined') {
    return;
  }

  const currentParams = new URLSearchParams(location.search);
  const isAlreadySynced = !text
    ? !currentParams.has(URL_SEARCH_PARAMS_TEXT)
    : currentParams.get(URL_SEARCH_PARAMS_TEXT) === text;
  if (isAlreadySynced) {
    return;
  }

  urlSyncTimerId = window.setTimeout(() => {
    urlSyncTimerId = undefined;
    if (typeof location === 'undefined' || typeof history === 'undefined') {
      return;
    }
    const url = new URL(location.href);
    if (!text) {
      url.searchParams.delete(URL_SEARCH_PARAMS_TEXT);
    } else {
      url.searchParams.set(URL_SEARCH_PARAMS_TEXT, text);
    }
    history.replaceState(null, '', url.toString());
  }, URL_SYNC_DEBOUNCE_MS);
}, store);
