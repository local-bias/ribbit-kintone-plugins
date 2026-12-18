import { pathToFileURL } from 'node:url';
import { pathExists, resolvePath } from './cli-utils.mjs';
import { CONFIG_FILE_NAME, DEFAULT_PORT, PLUGIN_CONFIG_FILE_NAME } from './constants.mjs';

/**
 * ESM モジュールの default export を読み込む。
 * @param {string} modulePath
 * @param {string} [cwd]
 */
export async function importDefault(modulePath, cwd = process.cwd()) {
  const resolved = resolvePath(modulePath, cwd);
  const loaded = await import(pathToFileURL(resolved).href);
  return loaded.default;
}

export function getDefaultK2Config() {
  return {
    version: 1,
    server: { port: DEFAULT_PORT },
  };
}

/**
 * k2 設定ファイルを読み込む。明示指定時に存在しない場合はエラーを投げる。
 * @param {string | undefined} configFileName
 * @param {string} [cwd]
 */
export async function loadK2Config(configFileName, cwd = process.cwd()) {
  const filePath = resolvePath(configFileName ?? CONFIG_FILE_NAME, cwd);
  if (!(await pathExists(filePath))) {
    if (configFileName) {
      throw new Error(`Config file not found: ${configFileName}`);
    }
    return null;
  }
  return importDefault(filePath, cwd);
}

/**
 * plugin.config.mjs の default export を読み込む。
 * @param {string | undefined} [configFileName]
 * @param {string} [cwd]
 */
export async function importPluginConfig(configFileName, cwd = process.cwd()) {
  return importDefault(configFileName ?? PLUGIN_CONFIG_FILE_NAME, cwd);
}
