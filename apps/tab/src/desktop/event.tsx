import { isMobile, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { RECORD_ROOT_SELECTOR } from '@/lib/constants';
import { manager } from '@/lib/event-manager';
import { isDev } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getRequiredFieldCodes } from '@/lib/required-fields';
import { getWatchedFieldCodes, isAllFieldsTab } from '@/lib/tab-visibility';
import { isFieldVisibleInCondition } from '@/lib/visibility';
import type { TargetScreen } from '@/schema/plugin-config';
import { refresh, restoreAllElements } from './actions';
import App from './components';
import {
  currentAppFieldsAtom,
  currentAppFieldToGroupMapAtom,
  currentRecordAtom,
  currentScreenAtom,
  missingRequiredFieldCodesAtom,
  pluginCommonConfigAtom,
  resolveViewerAtom,
  selectedConditionAtom,
  selectedTabIdAtom,
  validPluginConditionsAtom,
  visiblePluginConditionsAtom,
} from './public-state';
import { detachTabLayout, mountTabList } from './render';
import { handleInitialTabResolveAtom, handleVisibleConditionsSyncAtom } from './states/tab';

const SHOW_EVENTS = [
  'app.record.create.show',
  'app.record.edit.show',
  'app.record.detail.show',
] as const satisfies kintoneAPI.js.EventType[];

const SUBMIT_EVENTS = [
  'app.record.create.submit',
  'app.record.edit.submit',
] as const satisfies kintoneAPI.js.EventType[];

/** イベントタイプから、タブの表示条件で使用する画面種別を判定します */
const toTargetScreen = (eventType: string): TargetScreen => {
  if (eventType.includes('create')) {
    return 'create';
  }
  if (eventType.includes('edit')) {
    return 'edit';
  }
  return 'detail';
};

/**
 * 現在の表示対象タブ数に応じて、タブUIのマウント状態と要素の表示状態を同期します
 *
 * - 表示できるタブが0件のときは横並びレイアウトを解除し、非表示にしていた要素をすべて戻します
 * - 1件以上のときはタブUIを描画し、選択中のタブ設定を反映します
 */
const syncTabPresentation = async (options?: { forceRefresh?: boolean }) => {
  const visible = store.get(visiblePluginConditionsAtom);
  if (visible.length === 0) {
    detachTabLayout();
    await restoreAllElements();
    return;
  }

  const target = document.querySelector(RECORD_ROOT_SELECTOR);
  if (!target) {
    console.warn(`[plugin] ${t('desktop.error.rootNotFound')}`, RECORD_ROOT_SELECTOR);
    return;
  }

  mountTabList(<App />, target);
  await refresh({ force: options?.forceRefresh });
};

/**
 * 表示条件・必須フィールドの変更監視を重複なく登録します
 */
const watchedConditionCodes = new Set<string>();
const watchedRequiredCodes = new Set<string>();
let conditionWatchRegistered = false;
let requiredWatchRegistered = false;

const registerConditionFieldWatchers = () => {
  if (conditionWatchRegistered) {
    return;
  }
  conditionWatchRegistered = true;

  const conditions = store.get(validPluginConditionsAtom);
  const codes = getWatchedFieldCodes(conditions);
  if (codes.length === 0) {
    return;
  }
  for (const code of codes) {
    watchedConditionCodes.add(code);
  }

  const events = ['app.record.create.change', 'app.record.edit.change'].flatMap((prefix) =>
    codes.map((code) => `${prefix}.${code}`)
  );

  // changeイベントのハンドラはPromiseを返却できないため、
  // レコードの反映と選択タブIDの整合を同期的に行い、再描画は待たずに実行します
  manager.addChangeEvents(events, (event) => {
    store.set(currentRecordAtom, event.record);
    store.set(handleVisibleConditionsSyncAtom);
    syncTabPresentation().catch((error: unknown) => {
      console.error(`[plugin] ${t('desktop.error.render')}`, error);
    });
    return event;
  });
};

/**
 * 必須フィールドの入力・クリアを監視し、タブの未入力バッジをリアルタイムに更新します
 *
 * すでに表示条件の監視対象になっているフィールドは重複登録しません。
 * フィールド情報の取得に失敗しても、タブ本体の動作には影響させません。
 */
const registerRequiredFieldWatchers = async () => {
  if (requiredWatchRegistered) {
    return;
  }
  if (!store.get(pluginCommonConfigAtom).notifiesMissingRequiredFields) {
    return;
  }
  if (store.get(currentScreenAtom) === 'detail') {
    return;
  }

  try {
    const fields = await store.get(currentAppFieldsAtom);
    const codes = getRequiredFieldCodes(fields).filter(
      (code) => !watchedConditionCodes.has(code) && !watchedRequiredCodes.has(code)
    );
    requiredWatchRegistered = true;
    if (codes.length === 0) {
      return;
    }
    for (const code of codes) {
      watchedRequiredCodes.add(code);
    }

    const events = ['app.record.create.change', 'app.record.edit.change'].flatMap((prefix) =>
      codes.map((code) => `${prefix}.${code}`)
    );

    manager.addChangeEvents(events, (event) => {
      store.set(currentRecordAtom, event.record);
      return event;
    });
  } catch (error) {
    isDev && console.warn('[plugin] 必須フィールドの変更監視を登録できませんでした', error);
  }
};

/**
 * レコード画面へタブを描画し、選択中のタブに合わせて表示を切り替えます
 *
 * 例外は呼び出し元で握りつぶすため、この関数の中では素直に投げて構いません
 */
const renderTabs = async (event: kintoneAPI.js.Event) => {
  // モバイルはレコード画面のレイアウトが異なるため、タブの描画対象外とする
  if (isMobile(event.type)) {
    return;
  }

  if (store.get(validPluginConditionsAtom).length === 0) {
    return;
  }

  store.set(currentScreenAtom, toTargetScreen(event.type));
  store.set(currentRecordAtom, event.record);
  await store.set(resolveViewerAtom);

  // 初期表示時に表示できるタブが0件でも、その後の入力で条件を満たしてタブが出現しうるため
  // フィールド変更監視は常に先に登録しておく
  registerConditionFieldWatchers();

  store.set(handleInitialTabResolveAtom);
  await syncTabPresentation({ forceRefresh: true });

  // 必須バッジのリアルタイム更新は補助機能のため、タブ描画後に登録する
  await registerRequiredFieldWatchers();
};

/**
 * タブの描画は、失敗してもレコード画面の表示を妨げてはいけません
 *
 * イベントマネージャへ例外を渡すと`event.error`が設定され、レコード画面に
 * プラグインのエラーが表示されてしまうため、ここで握りつぶして記録だけ行います。
 * タブが出ないだけで、レコード自体は通常どおり閲覧・編集できます。
 */
manager.add(SHOW_EVENTS, async (event) => {
  try {
    await renderTabs(event);
  } catch (error) {
    console.error(`[plugin] ${t('desktop.error.render')}`, error);
  }
  return event;
});

/**
 * 未入力の必須フィールドが非表示のタブにある場合に、そのタブへ切り替えます
 *
 * kintoneは非表示のフィールドも必須チェックの対象にするため、
 * 切り替えておかないとエラーの原因が画面上に見えません。
 *
 * 例外は呼び出し元で握りつぶすため、この関数の中では素直に投げて構いません
 */
const switchToTabWithMissingRequiredField = async (event: kintoneAPI.js.Event) => {
  if (isMobile(event.type)) {
    return;
  }
  if (!store.get(pluginCommonConfigAtom).notifiesMissingRequiredFields) {
    return;
  }

  store.set(currentRecordAtom, event.record);

  const [missing, fieldToGroupMap] = await Promise.all([
    store.get(missingRequiredFieldCodesAtom),
    store.get(currentAppFieldToGroupMapAtom),
  ]);
  if (missing.length === 0) {
    return;
  }

  const hasVisibleMissingField = (condition: (typeof conditions)[number]) =>
    missing.some((code) =>
      isFieldVisibleInCondition({
        condition,
        fieldCode: code,
        fieldToGroupMap,
      })
    );

  const conditions = store.get(visiblePluginConditionsAtom);
  const selected = store.get(selectedConditionAtom);
  if (selected !== null && hasVisibleMissingField(selected)) {
    return;
  }

  // まずは通常の個別タブから探し、見つからなければ「すべて表示」タブも含めて探す
  const targetCondition =
    conditions.find(
      (condition) => !isAllFieldsTab(condition) && hasVisibleMissingField(condition)
    ) ?? conditions.find(hasVisibleMissingField);
  if (!targetCondition) {
    return;
  }

  store.set(selectedTabIdAtom, targetCondition.id);
  await refresh();
  isDev && console.log('⚠ 未入力の必須フィールドを含むタブへ切り替えました', missing);
};

/**
 * この処理は保存を助けるためのものなので、失敗しても保存を妨げてはいけません
 *
 * イベントマネージャへ例外を渡すと`event.error`が設定され、kintoneが保存を中断します。
 * 判定にはアプリのフィールド情報の取得(REST API)を伴い、通信の失敗もありうるため、
 * ここで握りつぶして記録だけ行い、保存はそのまま続行させます
 * (未入力であれば、この後にkintone自身が保存を中断します)。
 */
manager.add(SUBMIT_EVENTS, async (event) => {
  try {
    await switchToTabWithMissingRequiredField(event);
  } catch (error) {
    console.error(`[plugin] ${t('desktop.error.submit')}`, error);
  }
  return event;
});
