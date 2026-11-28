import { execFile } from 'node:child_process';
import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { buildVariantManifests } from './manifest';
import type { PluginConfigModule, PluginEdition } from './types';

const run = promisify(execFile);

const ENTRY_CANDIDATES = ['index.ts', 'index.tsx', 'index.js', 'index.jsx', 'index.mjs'];

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveEntry(dir: string): Promise<string | null> {
  for (const name of ENTRY_CANDIDATES) {
    const candidate = join(dir, name);
    if (await exists(candidate)) {
      return candidate;
    }
  }
  return null;
}

type RsbuildModule = {
  createRsbuild: (opts: {
    cwd: string;
    rsbuildConfig: Record<string, unknown>;
  }) => Promise<{ build: () => Promise<unknown> }>;
};

type PluginReactModule = {
  pluginReact: (opts: Record<string, unknown>) => unknown;
};

/**
 * 指定したアプリを指定エディション（oss / plus）で未署名ビルドする。
 * - `src/edition/<edition>.ts` が存在する場合、RSBuild の resolve.alias で `#edition` を差し替える。
 *   これにより Git 作業ツリーを一切汚さず、OSS ビルドへ有料コードが 1 バイトも混入しない。
 */
export async function buildAppForEdition(params: {
  appDir: string;
  edition?: PluginEdition;
  key?: string;
}): Promise<{ outDir: string; edition: PluginEdition }> {
  const appDir = resolve(params.appDir);
  const hasEditionDir = await exists(join(appDir, 'src', 'edition'));
  const edition: PluginEdition = params.edition ?? (hasEditionDir ? 'plus' : 'oss');
  const outDir = join(appDir, '.plugin', 'contents');

  // 1. アプリの @konomi-app/k2 経由で @rsbuild/core と @rsbuild/plugin-react を解決する
  const reqApp = createRequire(join(appDir, 'package.json'));
  const k2PkgPath = reqApp.resolve('@konomi-app/k2/package.json');
  const reqK2 = createRequire(k2PkgPath);
  const { createRsbuild } = reqK2('@rsbuild/core') as RsbuildModule;
  const { pluginReact } = reqK2('@rsbuild/plugin-react') as PluginReactModule;

  // 2. エントリポイント解決
  const entries: Record<string, string> = {};
  const configEntry = await resolveEntry(join(appDir, 'src', 'config'));
  const desktopEntry = await resolveEntry(join(appDir, 'src', 'desktop'));
  if (configEntry) entries.config = configEntry;
  if (desktopEntry) entries.desktop = desktopEntry;
  if (Object.keys(entries).length === 0) {
    throw new Error(`ビルド用エントリポイントが見つかりません: ${join(appDir, 'src')}`);
  }

  // 3. #edition / #edition-config / #edition-desktop および @ モジュール解決（aliasStrategy: 'prefer-alias' のため @ も明示）
  const editionFile = join(appDir, 'src', 'edition', `${edition}.ts`);
  const editionConfigFile = join(appDir, 'src', 'edition', `config-${edition}.ts`);
  const editionDesktopFile = join(appDir, 'src', 'edition', `desktop-${edition}.ts`);
  const alias: Record<string, string> = {
    '@': join(appDir, 'src'),
  };
  if (await exists(editionFile)) {
    alias['#edition'] = editionFile;
  }
  if (await exists(editionConfigFile)) {
    alias['#edition-config'] = editionConfigFile;
  }
  if (await exists(editionDesktopFile)) {
    alias['#edition-desktop'] = editionDesktopFile;
  }

  const prevEditionEnv = process.env.PLUGIN_EDITION;
  process.env.PLUGIN_EDITION = edition;
  try {
    // 4. RSBuild で JS ビルド
    const rsbuild = await createRsbuild({
      cwd: appDir,
      rsbuildConfig: {
        plugins: [pluginReact({ swcReactOptions: { runtime: 'automatic' } })],
        source: {
          entry: entries,
          define: {
            'import.meta.env.PLUGIN_EDITION': JSON.stringify(edition),
            'process.env.PLUGIN_EDITION': JSON.stringify(edition),
          },
        },
        resolve: {
          aliasStrategy: 'prefer-alias',
          alias,
        },
        output: {
          target: 'web',
          distPath: { root: outDir, js: '' },
          filename: { js: '[name].js' },
          filenameHash: false,
          cleanDistPath: true,
          injectStyles: true,
          sourceMap: { js: false },
          minify: true,
        },
        performance: {
          chunkSplit: { strategy: 'all-in-one' },
        },
        tools: {
          htmlPlugin: false,
        },
      },
    });
    await rsbuild.build();

    // 5. CSS ビルド（package.json に定義されているタスクのみ並列実行）
    const pkg = JSON.parse(await readFile(join(appDir, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const cssScripts = ['build:css-desktop', 'build:css-config'].filter((name) =>
      Boolean(pkg.scripts?.[name])
    );
    await Promise.all(
      cssScripts.map((scriptName) =>
        run('pnpm', ['run', scriptName], {
          cwd: appDir,
          env: { ...process.env, PLUGIN_EDITION: edition },
        })
      )
    );

    // 6. 静的コンテンツ（icon / config.html 等）をコピー
    const srcContentsDir = join(appDir, 'src', 'contents');
    if (await exists(srcContentsDir)) {
      await mkdir(outDir, { recursive: true });
      await cp(srcContentsDir, outDir, { recursive: true });
    }

    // 7. plugin.config.mjs から通常版 manifest.json を生成
    const configUrl = `${pathToFileURL(join(appDir, 'plugin.config.mjs')).href}?edition=${edition}&t=${Date.now()}`;
    const configMod = (await import(configUrl)) as { default: PluginConfigModule };
    const inferredKey = params.key ?? configMod.default.id.replace(/^ribbit-kintone-plugin-/, '');
    const available = new Set<string>();
    for (const file of ['desktop.js', 'desktop.css', 'config.js', 'config.css']) {
      if (await exists(join(outDir, file))) available.add(file);
    }
    const { prod } = buildVariantManifests({
      config: configMod.default,
      key: inferredKey,
      availableLocalAssets: available,
    });
    await writeFile(join(outDir, 'manifest.json'), `${JSON.stringify(prod, null, 2)}\n`, 'utf8');

    return { outDir, edition };
  } finally {
    if (prevEditionEnv === undefined) {
      delete process.env.PLUGIN_EDITION;
    } else {
      process.env.PLUGIN_EDITION = prevEditionEnv;
    }
  }
}
