import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { createDesktopPluginConfigAtoms } from '@repo/jotai';
import { atom } from 'jotai';
import { isUsagePluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { collapsedLanesState, maximizedState, toggleLaneKey } from './lib/view-state';

export const {
  pluginConfigAtom,
  configErrorAtom,
  pluginConditionsAtom,
  validPluginConditionsAtom,
} = createDesktopPluginConfigAtoms({
  restorePluginConfig,
  isConditionMet: isUsagePluginConditionMet,
});

/** 現在表示対象の条件 */
export const currentConditionAtom = atom<PluginCondition | null>(null);

/**
 * 担当者フィールドが設定されているか。
 * 未設定の場合はカードの担当者欄（「未割当」表示を含む）自体を描画しない。
 */
export const hasAssigneeFieldAtom = atom<boolean>(
  (get) => !!get(currentConditionAtom)?.assigneeFieldCode
);

/** 取得済みレコード */
export const kanbanRecordsAtom = atom<kintoneAPI.RecordData[]>([]);

/** 一覧表示時の絞り込み・ソート条件（kintone の getQueryCondition で取得したもの） */
export const kanbanQueryConditionAtom = atom<string | undefined>(undefined);

/** レコードの読み込みが完了しているか */
export const isRecordLoadedAtom = atom<boolean>(false);

/** レコードが存在しない状態のフラグ */
export const isNoRecordsAtom = atom<boolean>((get) => {
  const records = get(kanbanRecordsAtom);
  const isRecordLoaded = get(isRecordLoadedAtom);
  return isRecordLoaded && records.length === 0;
});

/** 現在のアプリID */
export const kanbanAppIdAtom = atom<number>(0);

/** 新規カードダイアログの開閉状態 */
export const addCardDialogOpenAtom = atom<boolean>(false);

/** 新規カード追加時の初期ステータス */
export const addCardInitialStatusAtom = atom<string | null>(null);

/** 新規カード追加時の初期グループ（2階層カラム用） */
export const addCardInitialGroupAtom = atom<string | null>(null);

/** カード検索クエリ */
export const kanbanSearchQueryAtom = atom<string>('');

/** 担当者フィルタ（null = 指定なし） */
export const filterAssigneeAtom = atom<string | null>(null);

/** 優先度フィルタ（null = 指定なし） */
export const filterPriorityAtom = atom<string | null>(null);

/** 期限バケットフィルタ（null = 指定なし） */
export const filterDeadlineBucketAtom = atom<
  'overdue' | 'today' | 'soon' | 'future' | 'none' | null
>(null);

/** 適用中フィルタの件数（UI のアクティブバッジ表示用） */
export const activeFilterCountAtom = atom<number>((get) => {
  let count = 0;
  if (get(filterAssigneeAtom)) count++;
  if (get(filterPriorityAtom)) count++;
  if (get(filterDeadlineBucketAtom)) count++;
  return count;
});

/** 全フィルタをクリア */
export const clearAllFiltersAtom = atom(null, (_, set) => {
  set(filterAssigneeAtom, null);
  set(filterPriorityAtom, null);
  set(filterDeadlineBucketAtom, null);
});

/** アプリのフォームフィールド（フィールドラベル解決用） */
export const kanbanFormFieldsAtom = atom<kintoneAPI.FieldProperty[]>([]);

/**
 * アプリのプロセス管理設定（null = 未取得 or 対象外）。
 * カラムにステータスフィールドを指定した場合のみ取得する。
 */
export const kanbanAppStatusAtom = atom<kintoneAPI.AppStatus | null>(null);

/** レコード編集ダイアログの状態（null = 閉じている） */
export const editRecordDialogAtom = atom<{ taskId: string; taskTitle: string } | null>(null);

/** 現在ドラッグ中のカードID（null = ドラッグ中なし） */
export const draggingCardIdAtom = atom<string | null>(null);

/** 現在のドロップターゲット（null = 指定なし） */
export const dropTargetAtom = atom<{ status: string; group: string } | null>(null);

/** 折りたたんでいるカラム（2階層の場合はグループ）の内部キー */
export const collapsedLaneKeysAtom = atom<readonly string[]>([]);

/** カラムの折りたたみを切り替え、このブラウザに保存する */
export const toggleLaneAtom = atom(null, (get, set, laneKey: string) => {
  const nextKeys = toggleLaneKey(get(collapsedLaneKeysAtom), laneKey);
  set(collapsedLaneKeysAtom, nextKeys);

  const viewId = get(currentConditionAtom)?.viewId;
  if (viewId) {
    collapsedLanesState.save({ appId: get(kanbanAppIdAtom), viewId }, nextKeys);
  }
});

/** ボードを画面全体に広げているか */
export const isMaximizedAtom = atom<boolean>(false);

/** 全画面表示を切り替え、このブラウザに保存する */
export const toggleMaximizedAtom = atom(null, (get, set) => {
  const isMaximized = !get(isMaximizedAtom);
  set(isMaximizedAtom, isMaximized);

  const viewId = get(currentConditionAtom)?.viewId;
  if (viewId) {
    maximizedState.save({ appId: get(kanbanAppIdAtom), viewId }, isMaximized);
  }
});
