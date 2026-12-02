import { getAppId } from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { isDev } from '@/lib/global';
import { getSelectedTabStorageKey, resolveInitialTabIndex } from '@/lib/selected-tab';
import { refresh, scrollToRecordTop } from '../actions';
import {
  pluginCommonConfigAtom,
  selectedTabIdAtom,
  visiblePluginConditionsAtom,
} from '../public-state';

/**
 * localStorageは、プライベートウィンドウやブラウザの設定によって参照・書き込みが
 * 例外になる場合があるため、失敗しても機能に影響しないよう握りつぶします
 */
const readStoredConditionId = (): string | null => {
  const app = getAppId();
  if (!app) {
    return null;
  }
  try {
    return localStorage.getItem(getSelectedTabStorageKey(app));
  } catch (error) {
    isDev && console.warn('[plugin] 選択中のタブを読み込めませんでした', error);
    return null;
  }
};

const writeStoredConditionId = (conditionId: string) => {
  const app = getAppId();
  if (!app) {
    return;
  }
  try {
    localStorage.setItem(getSelectedTabStorageKey(app), conditionId);
  } catch (error) {
    isDev && console.warn('[plugin] 選択中のタブを保存できませんでした', error);
  }
};

/**
 * URLの指定と前回の選択状態から、初期表示するタブを決定します
 */
export const handleInitialTabResolveAtom = atom(null, (get, set) => {
  const conditions = get(visiblePluginConditionsAtom);
  if (conditions.length === 0) {
    set(selectedTabIdAtom, null);
    return;
  }
  const { remembersSelectedTab } = get(pluginCommonConfigAtom);
  const index = resolveInitialTabIndex({
    conditions,
    search: globalThis.location?.search ?? '',
    storedId: remembersSelectedTab ? readStoredConditionId() : null,
  });
  set(selectedTabIdAtom, conditions[index]?.id ?? conditions[0]?.id ?? null);
});

/**
 * 表示条件の再評価によってタブの一覧が変わったあと、選択中のタブIDを整合させます
 *
 * - 現在選択中のタブが表示対象に残っていれば、並び位置が変わってもそのまま維持します
 * - 0件から復帰した場合や選択中タブが消えた場合は、初期解決(または先頭タブ)へ寄せます
 */
export const handleVisibleConditionsSyncAtom = atom(null, (get, set) => {
  const conditions = get(visiblePluginConditionsAtom);
  if (conditions.length === 0) {
    set(selectedTabIdAtom, null);
    return;
  }
  const currentId = get(selectedTabIdAtom);
  if (currentId && conditions.some((condition) => condition.id === currentId)) {
    return;
  }
  // 未選択(初期0件からの出現)ならURL・記憶から解決、選択中タブが消えた場合は先頭へ寄せる
  if (currentId === null) {
    set(handleInitialTabResolveAtom);
  } else {
    set(selectedTabIdAtom, conditions[0]?.id ?? null);
  }
});

/**
 * タブの選択を切り替え、レコード画面の表示状態を更新します
 */
export const handleTabChangeAtom = atom(null, async (get, set, index: number) => {
  const conditions = get(visiblePluginConditionsAtom);
  const condition = conditions[index];
  if (!condition) {
    return;
  }
  set(selectedTabIdAtom, condition.id);

  const common = get(pluginCommonConfigAtom);
  if (common.remembersSelectedTab) {
    writeStoredConditionId(condition.id);
  }

  await refresh();

  if (common.scrollsToTopOnTabChange) {
    scrollToRecordTop();
  }
});
