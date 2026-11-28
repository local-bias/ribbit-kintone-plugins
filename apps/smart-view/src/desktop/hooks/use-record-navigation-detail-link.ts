import { useAtomValue } from '@repo/jotai';
import { type MouseEventHandler, useCallback, useMemo, useRef } from 'react';
import {
  buildRecordDetailHrefFromCondition,
  getActiveRecordNavigationContextId,
  saveRecordNavigationContext,
} from '@/desktop/lib/record-navigation';
import { currentAppIdAtom } from '@/desktop/states/kintone';
import { recordNavigationRecordIdsAtom } from '@/desktop/states/record-navigation';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';

type Params = {
  condition: PluginCondition;
  queryString: string;
  recordId: string;
};

export const useRecordNavigationDetailLink = ({ condition, queryString, recordId }: Params) => {
  const appId = useAtomValue(currentAppIdAtom);
  // 同フレーム内の onMouseDown / onClick 二重保存を抑止するためのタイムスタンプ
  const lastSavedAtRef = useRef(0);
  const contextId = getActiveRecordNavigationContextId();

  const href = useMemo(
    () => buildRecordDetailHrefFromCondition({ condition, contextId, queryString, recordId }),
    [condition, contextId, queryString, recordId]
  );

  const saveContext = useCallback(() => {
    const now = Date.now();
    // 同じクリック内で onMouseDown → onClick が連続して発火するため、
    // 200ms 以内の重複呼び出しはスキップする（mousedown のみで十分なケースが多い）。
    if (now - lastSavedAtRef.current < 200) {
      return;
    }
    lastSavedAtRef.current = now;

    const recordIds = store.get(recordNavigationRecordIdsAtom);

    // 一覧画面の URL 上に保持されている `sv_*` 検索パラメータをクリック時点でスナップショットし、
    // パンくずリストの「一覧」リンクから検索条件を維持したまま戻れるようにする。
    const listSearchParams: Record<string, string> = {};
    new URLSearchParams(location.search).forEach((value, key) => {
      if (key.startsWith('sv_')) {
        listSearchParams[key] = value;
      }
    });

    saveRecordNavigationContext({
      appId,
      condition,
      contextId,
      queryString,
      recordIds,
      listSearchParams,
    });
  }, [appId, condition, contextId, queryString]);

  const onClick = useCallback<MouseEventHandler<HTMLAnchorElement>>(() => {
    saveContext();
  }, [saveContext]);
  const onMouseDown = useCallback<MouseEventHandler<HTMLAnchorElement>>(() => {
    saveContext();
  }, [saveContext]);

  return { href, onClick, onMouseDown };
};
