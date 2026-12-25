import config from '@/../plugin.config.mjs';

const {
  manifest: { base: baseManifest },
} = config;

export const PLUGIN_NAME = baseManifest.name.ja;

export const LOCAL_STORAGE_KEY = 'ribbit-kintone-plugin';
