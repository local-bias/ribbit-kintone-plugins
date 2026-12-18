import { access } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * 先頭の `~` をホームディレクトリへ展開する。
 * @param {string} targetPath
 * @returns {string}
 */
export function expandHome(targetPath) {
  if (targetPath === '~') {
    return homedir();
  }
  if (targetPath.startsWith('~/') || targetPath.startsWith('~\\')) {
    return join(homedir(), targetPath.slice(2));
  }
  return targetPath;
}

/**
 * ホームディレクトリ展開を行ったうえで絶対パスへ解決する。
 * @param {string} targetPath
 * @param {string} [cwd]
 * @returns {string}
 */
export function resolvePath(targetPath, cwd = process.cwd()) {
  return resolve(cwd, expandHome(targetPath));
}

/**
 * ファイルまたはディレクトリの存在を確認する。
 * @param {string} targetPath
 * @returns {Promise<boolean>}
 */
export async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const wrap = (code, text) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);

export const ansi = {
  green: (text) => wrap('32', text),
  cyan: (text) => wrap('36', text),
  gray: (text) => wrap('90', text),
  red: (text) => wrap('31', text),
};

/**
 * タイムスタンプ付きのイベントログを出力する。
 * @param {string} scope
 * @param {string} message
 */
export function logEvent(scope, message) {
  const time = new Date().toLocaleTimeString();
  console.log(`${ansi.gray(`${time} `)}${ansi.cyan(`[${scope}] `)}${message}`);
}
