import config from '@/../plugin.config.mjs';

export const PLUGIN_NAME = config.manifest.base.name.ja;

// レガシー: IndexedDBキャッシュ(desktop/cache-control)導入前に使っていたlocalStorageキーで、
// 現在は初回ロード時に削除するためだけに参照している。新規のキャッシュ用途では使用しないこと。
export const LOCAL_STORAGE_KEY = `🐸${config.id}-cache`;
