import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

const KINTONE_SETUP_FILE = fileURLToPath(new URL('./kintone-setup.ts', import.meta.url));

export interface AppVitestConfigOptions {
  /** テスト実行環境。既定は 'node' */
  environment?: 'node' | 'happy-dom';
  /** `@` に加えて登録するパスエイリアス（呼び出し元ファイルからの相対パス） */
  aliases?: Record<string, string>;
  /** 共通 kintone グローバルスタブを読み込むかどうか。既定は true */
  kintoneSetup?: boolean;
  /** 追加の setupFiles（呼び出し元ファイルからの相対パス） */
  setupFiles?: string[];
  /** テスト対象ファイルのパターン */
  include?: string[];
  /** 既定の除外パターン（`node_modules` 等）に追加する除外パターン */
  exclude?: string[];
}

/**
 * kintone プラグイン（apps/*）共通の Vitest 設定を生成する。
 *
 * - `@` エイリアスを `./src` に自動設定する
 * - `aliases` に渡した相対パスは呼び出し元の `import.meta.url` 基準で解決する
 * - 既定で共通 kintone グローバルスタブ（`kintone-setup.ts`）を読み込む
 */
export function createAppVitestConfig(metaUrl: string, options: AppVitestConfigOptions = {}) {
  const {
    environment = 'node',
    aliases = {},
    kintoneSetup = true,
    setupFiles = [],
    include,
    exclude,
  } = options;

  const resolvedAliases: Record<string, string> = {
    '@': fileURLToPath(new URL('./src', metaUrl)),
  };
  for (const [key, relPath] of Object.entries(aliases)) {
    resolvedAliases[key] = fileURLToPath(new URL(relPath, metaUrl));
  }

  const resolvedSetupFiles = [
    ...(kintoneSetup ? [KINTONE_SETUP_FILE] : []),
    ...setupFiles.map((relPath) => fileURLToPath(new URL(relPath, metaUrl))),
  ];

  return defineConfig({
    resolve: {
      alias: resolvedAliases,
    },
    test: {
      environment,
      ...(environment === 'happy-dom'
        ? {
            environmentOptions: {
              happyDOM: {
                url: 'https://example.cybozu.com/k/1/',
              },
            },
          }
        : {}),
      ...(resolvedSetupFiles.length > 0 ? { setupFiles: resolvedSetupFiles } : {}),
      ...(include ? { include } : {}),
      ...(exclude && exclude.length > 0
        ? { exclude: [...configDefaults.exclude, ...exclude] }
        : {}),
    },
  });
}
