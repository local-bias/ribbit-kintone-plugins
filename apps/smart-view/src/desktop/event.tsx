import { css } from '@emotion/css';
import { getQuery, getSortFromQuery } from '@konomi-app/kintone-utilities';
import { HOST_ATTRIBUTE, mountShadowApp, type ShadowMount } from '@repo/shadow-dom';
import { smartViewEdition } from '#edition';
import { smartViewDesktopEdition } from '#edition-desktop';
import { URL_SEARCH_PARAMS_EXTRACTED_PREFIX, VIEW_ROOT_ID } from '@/lib/constants';
import { manager } from '@/lib/event-manager';
import { resolveExtractedInputDefaultValue } from '@/lib/extracted-input-default';
import { isDev, PLUGIN_ID } from '@/lib/global';
import { restorePluginConfig } from '@/lib/plugin';
import { store } from '@/lib/store';
import { showNotification } from '@/lib/utilities';
import App from './app';
import {
  scheduleExpiredAppSchemaCacheCleanup,
  scheduleExpiredJoinedRecordCacheCleanup,
  scheduleExpiredRecordCacheCleanup,
} from './cache-controller';
import { initializeAppFormLayout } from './initialize-app-form-layout';
import { initializeAppProperties } from './initialize-app-properties';
import { initializeRecords } from './initialize-records';
import {
  initializeRecordDetailNavigation,
  resetActiveRecordNavigationContextId,
  scheduleExpiredRecordNavigationContextCleanup,
} from './lib/record-navigation';
import { getDesktopStyleSheets } from './shadow-styles';
import { paginationChunkAtom } from './states/pagination';
import {
  defaultSortConditionAtom,
  extractedSearchConditionsAtom,
  initializeTableDensityAtom,
  pluginConditionAtom,
  viewTypeAtom,
} from './states/plugin';

let currentMount: ShadowMount | null = null;

const unmountCurrent = (): void => {
  if (!currentMount) {
    return;
  }
  try {
    currentMount.unmount();
  } catch (error) {
    isDev && console.error('[plugin] 古い一覧の片付けに失敗しました', error);
  } finally {
    currentMount = null;
  }
};

/**
 * 一覧を描画する Shadow Root を返す。何度呼んでも、同じマウント先なら同じものを返す。
 *
 * kintone の既定スタイルや顧客のカスタマイズ CSS の影響を受けないよう、Shadow Root の中に描画する。
 * キーボードイベントは入力欄で起きたものだけを止める。外側のショートカットが入力中に動くのは防ぎつつ、
 * document で keydown を受ける dnd-kit の KeyboardSensor（表示フィールドの並べ替え）を動かすため
 */
const mountView = (container: HTMLElement): ShadowMount => {
  // 以前は描画先の要素を React のルートにしていて、中身が置き換わっていた。
  // カスタムビューの HTML に書かれた他の要素などが残らないよう、ホスト要素以外を取り除く
  for (const node of Array.from(container.childNodes)) {
    if (!(node instanceof Element && node.getAttribute(HOST_ATTRIBUTE) === PLUGIN_ID)) {
      node.remove();
    }
  }
  const mount = mountShadowApp({
    container,
    key: PLUGIN_ID,
    styleSheets: getDesktopStyleSheets(),
    isolateKeyboardEvents: 'editable',
  });
  if (currentMount !== mount) {
    unmountCurrent();
    currentMount = mount;
  }
  return mount;
};

manager.add(['app.record.index.show'], async (event) => {
  const { config } = restorePluginConfig();
  const targetCondition = config.conditions.find(
    (condition) => Number(condition.viewId) === event.viewId
  );
  if (!targetCondition) {
    // 対象外の一覧に切り替えたとき、前の一覧の React ルートを残さない
    unmountCurrent();
    return event;
  }

  document.body.classList.add(css`
    .gaia-argoui-app-index-pager,
    .category-left-gaia {
      display: none !important;
    }
  `);

  const rootElement =
    document.querySelector<HTMLElement>(`#${VIEW_ROOT_ID}`) ||
    document.querySelector<HTMLElement>('.gaia-app-indexview-customview-html') ||
    document.querySelector<HTMLElement>('.gaia-mobile-app-customview') ||
    document.querySelector<HTMLElement>('.contents-gaia');

  if (!rootElement) {
    unmountCurrent();
    showNotification({
      title: 'プラグインでエラーが発生しました',
      body: 'プラグインの一覧を表示する領域が見つかりませんでした',
    });
    return event;
  }

  const urlSearchParams = new URLSearchParams(location.search);
  const extractedSearchCondition = targetCondition.extractedInputs.map((input, index) => {
    const raw = urlSearchParams.get(`${URL_SEARCH_PARAMS_EXTRACTED_PREFIX}${index}`);
    // URLクエリに値が無い場合は、設定された初期値（固定値・相対日付など）を解決して使用する
    let value: string | string[] = resolveExtractedInputDefaultValue(input);
    if (raw !== null) {
      if (input.type === 'multi-select') {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.every((v) => typeof v === 'string')) {
            value = parsed;
          }
        } catch {
          // 不正な値は無視して初期値のまま
        }
      } else {
        value = raw;
      }
    }
    return { ...input, value };
  });

  if (targetCondition.isViewSortConditionEnabled) {
    const sortCondition = getSortFromQuery(getQuery() ?? '');
    store.set(defaultSortConditionAtom, sortCondition);
  }

  // React 19 optimized: Batch state updates more efficiently
  store.set(pluginConditionAtom, targetCondition);
  store.set(
    paginationChunkAtom,
    smartViewEdition.features.paginationChunkEditable
      ? targetCondition.paginationChunk || smartViewEdition.defaultPaginationChunk
      : smartViewEdition.defaultPaginationChunk
  );
  store.set(viewTypeAtom, targetCondition.viewType || 'table');
  store.set(initializeTableDensityAtom);

  // React 19 optimized: Process extracted search conditions efficiently
  for (const [index, condition] of extractedSearchCondition.entries()) {
    store.set(extractedSearchConditionsAtom(index), condition);
  }

  // 自プラグイン分の期限切れ・孤児化したキャッシュエントリ(削除済みビューや
  // 設定変更で使われなくなったconfigHashのエンベロープ等)をアイドル時に掃除する。
  // 初回表示以降呼び出されないと、loadRecordCacheEnvelopeがそのキーを読まない限り
  // 溜まり続けてquotaを圧迫するため、一覧表示のたびに毎回スケジュールする
  // 失敗時はinitializeRecords内でerrorAtomへ反映済みのため、ここではunhandled rejectionを
  // 防ぐためだけにcatchする
  initializeRecords(targetCondition)
    .then(() => scheduleExpiredRecordCacheCleanup())
    .catch((error) => {
      isDev && console.error('[plugin] レコードの取得に失敗しました', error);
    });
  initializeAppProperties(targetCondition);
  initializeAppFormLayout(targetCondition);
  scheduleExpiredAppSchemaCacheCleanup();
  scheduleExpiredJoinedRecordCacheCleanup();

  // 一覧ビューの再表示ごとに contextId をローテートし、
  // 古い `localStorage` エントリは TTL クリーンアップ任せにする。
  resetActiveRecordNavigationContextId();

  let mount: ShadowMount;
  try {
    mount = mountView(rootElement);
  } catch (error) {
    isDev && console.error('[plugin] 一覧の Shadow Root を作成できませんでした', error);
    showNotification({
      title: 'プラグインでエラーが発生しました',
      body: 'プラグインの一覧を表示できませんでした',
    });
    return event;
  }
  mount.render(<App />);
  scheduleExpiredRecordNavigationContextCleanup();

  smartViewDesktopEdition.preCacheOnIndexShow(targetCondition);

  return event;
});

manager.add(['app.record.detail.show'], (event) => {
  initializeRecordDetailNavigation(event);
  scheduleExpiredRecordNavigationContextCleanup();
  return event;
});
