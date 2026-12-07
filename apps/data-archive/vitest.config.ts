import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createAppVitestConfig } from '@repo/vitest-config';
import type { Plugin } from 'vitest/config';

const require = createRequire(import.meta.url);
const sqliteWasmPkgDir = dirname(require.resolve('@sqlite.org/sqlite-wasm/package.json'));
const sqliteWasmBrowserEntry = join(sqliteWasmPkgDir, 'sqlite-wasm/jswasm/sqlite3.mjs');

/**
 * `@sqlite.org/sqlite-wasm@3.51.0-build1` は package.json の `node` 条件が未同梱の `sqlite3-node.mjs` を指すため、
 * Vitest (Node) でもブラウザ用 ESM (`sqlite3.mjs`) を解決させる。
 */
const sqliteWasmVitestPlugin = (): Plugin => ({
  name: 'sqlite-wasm-vitest',
  enforce: 'pre',
  resolveId(source) {
    if (source === '@sqlite.org/sqlite-wasm') {
      return sqliteWasmBrowserEntry;
    }
    return null;
  },
});

const base = createAppVitestConfig(import.meta.url);

export default {
  ...base,
  plugins: [...(base.plugins ?? []), sqliteWasmVitestPlugin()],
};
