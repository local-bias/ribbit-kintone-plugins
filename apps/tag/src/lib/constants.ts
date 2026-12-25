import config from '../../plugin.config.mjs';

export const WORD_CLOUD_ROOT_ID = `konomi-app_word-cloud`;
export const PLUGIN_NAME = config.manifest.base.name.ja;

/** タグサジェスト用のローカルストレージキー */
export const TAG_CACHE_STORAGE_KEY = `🐸${config.id}-tag-cache`;
