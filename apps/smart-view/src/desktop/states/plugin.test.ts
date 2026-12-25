// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { URL_SEARCH_PARAMS_EXTRACTED_PREFIX, URL_SYNC_DEBOUNCE_MS } from '@/lib/constants';
import { getNewCondition, getNewExtractedInput } from '@/lib/plugin';
import { store } from '@/lib/store';
import { extractedSearchConditionsAtom, pluginConditionAtom } from './plugin';

const getExtractedUrlParam = (index: number): string | null =>
  new URLSearchParams(location.search).get(`${URL_SEARCH_PARAMS_EXTRACTED_PREFIX}${index}`);

const resetExtractedUrlParams = () => {
  const url = new URL(location.href);
  for (const key of Array.from(url.searchParams.keys())) {
    if (key.startsWith(URL_SEARCH_PARAMS_EXTRACTED_PREFIX)) {
      url.searchParams.delete(key);
    }
  }
  history.replaceState(null, '', url.toString());
};

describe('extractedSearchConditionsAtom のURL同期', () => {
  const extractedInput = {
    ...getNewExtractedInput(),
    type: 'text' as const,
    fieldCode: 'status',
    joinConditionId: null,
  };
  const baseCondition = {
    ...getNewCondition(),
    extractedInputs: [extractedInput],
  };

  beforeEach(() => {
    vi.useFakeTimers();
    resetExtractedUrlParams();
    store.set(pluginConditionAtom, null);
    store.set(extractedSearchConditionsAtom(0), {
      ...extractedInput,
      value: '',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetExtractedUrlParams();
    store.set(pluginConditionAtom, null);
    vi.useRealTimers();
  });

  test('追加検索条件の変更はデバウンス後にURLへ反映される', () => {
    store.set(pluginConditionAtom, baseCondition);
    store.set(extractedSearchConditionsAtom(0), {
      ...extractedInput,
      value: '進行中',
    });

    expect(getExtractedUrlParam(0)).toBeNull();

    vi.advanceTimersByTime(URL_SYNC_DEBOUNCE_MS);
    expect(getExtractedUrlParam(0)).toBe('進行中');
  });

  test('URLと一致している場合は不要な history.replaceState を呼ばない', () => {
    const replaceStateSpy = vi.spyOn(history, 'replaceState');
    try {
      store.set(pluginConditionAtom, baseCondition);
      vi.advanceTimersByTime(URL_SYNC_DEBOUNCE_MS);
      expect(replaceStateSpy).not.toHaveBeenCalled();
    } finally {
      replaceStateSpy.mockRestore();
    }
  });

  test('デバウンス待機中に location が破棄されても ReferenceError にならない', () => {
    store.set(pluginConditionAtom, baseCondition);
    store.set(extractedSearchConditionsAtom(0), {
      ...extractedInput,
      value: '破棄テスト',
    });

    vi.stubGlobal('location', undefined);
    expect(() => vi.advanceTimersByTime(URL_SYNC_DEBOUNCE_MS)).not.toThrow();
  });

  test('デバウンス待機中に pluginConditionAtom が null になると予約タイマーがキャンセルされる', () => {
    const replaceStateSpy = vi.spyOn(history, 'replaceState');
    try {
      store.set(pluginConditionAtom, baseCondition);
      store.set(extractedSearchConditionsAtom(0), {
        ...extractedInput,
        value: 'キャンセル対象',
      });
      store.set(pluginConditionAtom, null);

      vi.advanceTimersByTime(URL_SYNC_DEBOUNCE_MS);
      expect(replaceStateSpy).not.toHaveBeenCalled();
      expect(getExtractedUrlParam(0)).toBeNull();
    } finally {
      replaceStateSpy.mockRestore();
    }
  });
});
