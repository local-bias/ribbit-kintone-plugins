import { existsSync, readdirSync, statSync } from 'node:fs';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createRsbuild } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';
import { ensureCertificates } from './cert.mjs';
import { ansi, logEvent } from './cli-utils.mjs';
import { ENTRY_POINT_FILE_NAMES } from './constants.mjs';

const HOT_UPDATE_MARKER = '.hot-update.';

function getRsbuildPlugins() {
  return [pluginReact({ swcReactOptions: { runtime: 'automatic' } })];
}

function getBaseRsbuildConfig(params) {
  const { entries, outDir, minify, sourceMap, injectStyles, cleanDistPath } = params;
  return {
    plugins: getRsbuildPlugins(),
    source: { entry: entries },
    output: {
      target: 'web',
      distPath: { root: outDir, js: '' },
      filename: { js: '[name].js' },
      filenameHash: false,
      cleanDistPath,
      injectStyles,
      sourceMap: { js: sourceMap },
      minify,
    },
    splitChunks: false,
    tools: {
      htmlPlugin: false,
    },
  };
}

async function removeHotUpdateFiles(outDir) {
  if (!existsSync(outDir)) {
    return;
  }
  const fileNames = await readdir(outDir, { encoding: 'utf8' });
  await Promise.all(
    fileNames
      .filter((fileName) => fileName.includes(HOT_UPDATE_MARKER))
      .map((fileName) => rm(join(outDir, fileName), { force: true, recursive: true }))
  );
}

export function resolveEntryPoint(dir) {
  return ENTRY_POINT_FILE_NAMES.map((fileName) => join(dir, fileName)).find((filePath) =>
    existsSync(filePath)
  );
}

export function getAppEntryPoints(inputDir) {
  if (!existsSync(inputDir)) {
    return {};
  }
  const entries = {};
  for (const dirName of readdirSync(inputDir)) {
    const dirPath = join(inputDir, dirName);
    if (!statSync(dirPath).isDirectory()) {
      continue;
    }
    const filePath = resolveEntryPoint(dirPath);
    if (filePath) {
      entries[dirName] = filePath;
    }
  }
  return entries;
}

export function getPluginEntryPoints(params) {
  const entries = {};
  for (const [name, dir] of Object.entries({
    config: params.configEntry,
    desktop: params.desktopEntry,
  })) {
    const filePath = resolveEntryPoint(dir);
    if (filePath) {
      entries[name] = filePath;
    }
  }
  return entries;
}

export async function buildWithRsbuild(params) {
  const {
    entries,
    outDir,
    minify = true,
    sourcemap = false,
    injectStyles = true,
    cwd = process.cwd(),
  } = params;
  const sourceMap =
    sourcemap === 'inline' ? 'cheap-module-source-map' : sourcemap ? 'source-map' : false;
  const rsbuild = await createRsbuild({
    cwd,
    config: getBaseRsbuildConfig({
      entries,
      outDir,
      minify,
      sourceMap,
      injectStyles,
      cleanDistPath: true,
    }),
  });
  await rsbuild.build();
}

export async function startRsbuildDevServer(params) {
  const {
    entries,
    outDir,
    port,
    https,
    publicDir,
    onFirstCompile,
    onRecompile,
    cwd = process.cwd(),
  } = params;
  await mkdir(outDir, { recursive: true });
  await removeHotUpdateFiles(outDir);
  const rsbuildConfig = {
    ...getBaseRsbuildConfig({
      entries,
      outDir,
      minify: false,
      sourceMap: 'cheap-module-source-map',
      injectStyles: true,
      cleanDistPath: false,
    }),
    server: {
      port,
      host: '0.0.0.0',
      cors: { origin: true },
      ...(https ? { https } : {}),
      ...(publicDir ? { publicDir: { name: publicDir, copyOnBuild: false } } : {}),
    },
    dev: {
      assetPrefix: true,
      // kintone ページ上からローカル開発サーバーを読み込む構成のため、HMR/LiveReload の WS 接続を抑止する
      hmr: false,
      liveReload: false,
      // HMR 用の中間ファイルはディスクに書き出さない
      writeToDisk: (file) => !file.includes(HOT_UPDATE_MARKER),
    },
  };
  const rsbuild = await createRsbuild({ cwd, config: rsbuildConfig });
  if (onFirstCompile || onRecompile) {
    rsbuild.addPlugins([
      {
        name: 'k2-dev-hooks',
        setup(api) {
          api.onAfterDevCompile(async ({ isFirstCompile }) => {
            await (isFirstCompile ? onFirstCompile?.() : onRecompile?.());
          });
        },
      },
    ]);
  }
  const { port: actualPort, server } = await rsbuild.startDevServer();
  return { port: actualPort, close: () => server.close() };
}

export async function startDevServer(params) {
  const { entries, outDir, certDir, port, title, extraLines = [], cwd = process.cwd() } = params;
  const { key, cert } = ensureCertificates(certDir, { cwd });
  let notifyFirstCompile;
  const firstCompiled = new Promise((resolve) => {
    notifyFirstCompile = resolve;
  });
  const server = await startRsbuildDevServer({
    entries,
    outDir,
    port,
    https: { key, cert },
    publicDir: outDir,
    cwd,
    onFirstCompile: () => notifyFirstCompile(),
    onRecompile: () => logEvent('rsbuild', 'rebuild complete'),
  });
  void firstCompiled.then(() => {
    console.log(ansi.green(`\n✨ ${title}`));
    console.log(ansi.cyan(`   Local: https://localhost:${server.port}`));
    console.log(ansi.gray(`   Output: ${outDir}`));
    for (const line of extraLines) {
      console.log(ansi.gray(`   ${line}`));
    }
    console.log(ansi.gray('\n   Watching for changes...\n'));
  });
  return server;
}
