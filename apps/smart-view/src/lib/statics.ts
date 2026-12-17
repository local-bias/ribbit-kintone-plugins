import { smartViewEdition } from '#edition';
import config from '@/../plugin.config.mjs';

export const PLUGIN_KEY = smartViewEdition.key;
export const PLUGIN_NAME = config.manifest.base.name.ja;
export const PLUGIN_VERSION = config.manifest.base.version;

export const LOCAL_STORAGE_PREFIX = 'ribbit-kintone-plugin-';
export const LOCAL_STORAGE_KEY = smartViewEdition.localStorageKey;

export const URL_INQUIRY = 'https://form.konomi.app';
export const URL_PROMOTION = 'https://promotion.konomi.app/kintone-plugin/';
export const URL_PLUGIN_ZIP = `https://kintone-plugin.konomi.app/${PLUGIN_KEY}/plugin.zip`;

export const VIEW_ROOT_ID = 'ribbit-smart-view-root';

export const URL_SEARCH_PARAMS_TEXT = 'sv_searchtext';
export const URL_SEARCH_PARAMS_EXTRACTED_PREFIX = 'sv_ex_';

/**
 * 検索条件をURLへ同期する際のデバウンス時間(ms)
 *
 * キー入力ごとに history.replaceState を呼ぶと、ブラウザの呼び出し回数制限
 * (Safari は 100回/30秒 で SecurityError) に抵触するため、まとめて反映する
 */
export const URL_SYNC_DEBOUNCE_MS = 300;
