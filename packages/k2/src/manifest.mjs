import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import merge from 'deepmerge';
import { minify } from 'html-minifier-terser';
import { pathExists, resolvePath } from './cli-utils.mjs';
import { importPluginConfig } from './config.mjs';
import { isEnv, PLUGIN_CONTENTS_DIRECTORY } from './constants.mjs';

const DEFAULT_INPUT_DIR = join('src', 'contents');
const CONFIG_HTML_FILE_NAME = 'config.html';

/**
 * `src/contents` の静的ファイルを `.plugin/contents` へコピーし、`config.html` を圧縮する。
 * @param {{ inputDir?: string; outputDir?: string; cwd?: string }} [params]
 */
export async function copyPluginContents(params = {}) {
  const cwd = params.cwd ?? process.cwd();
  const inputDir = resolvePath(params.inputDir ?? DEFAULT_INPUT_DIR, cwd);
  const outputDir = resolvePath(params.outputDir ?? PLUGIN_CONTENTS_DIRECTORY, cwd);

  if (!(await pathExists(inputDir))) {
    throw new Error(`Plugin contents directory not found: ${params.inputDir ?? DEFAULT_INPUT_DIR}`);
  }
  await mkdir(outputDir, { recursive: true });
  await cp(inputDir, outputDir, { recursive: true, force: true });

  const configHtmlPath = join(outputDir, CONFIG_HTML_FILE_NAME);
  if (!(await pathExists(configHtmlPath))) {
    throw new Error(
      `Plugin HTML file not found. Create "${CONFIG_HTML_FILE_NAME}" in ${params.inputDir ?? DEFAULT_INPUT_DIR}.`
    );
  }

  const html = await readFile(configHtmlPath, 'utf8');
  const minified = await minify(html, {
    minifyCSS: true,
    collapseWhitespace: true,
    removeComments: true,
    removeOptionalTags: true,
    removeRedundantAttributes: true,
    removeScriptTypeAttributes: true,
    removeTagWhitespace: true,
    useShortDoctype: true,
  });
  await writeFile(configHtmlPath, minified, 'utf8');
}

/**
 * 指定環境（dev / prod / standalone）のマニフェストをマージして `manifest.json` を書き出す。
 * @param {'dev' | 'prod' | 'standalone'} env
 * @param {{ config?: any; cwd?: string; outputDir?: string }} [options]
 */
export async function outputManifest(env, options = {}) {
  if (!isEnv(env)) {
    throw new Error(`Invalid environment: "${env}". Use one of dev, prod, standalone.`);
  }
  const cwd = options.cwd ?? process.cwd();
  const outputDir = resolvePath(options.outputDir ?? PLUGIN_CONTENTS_DIRECTORY, cwd);
  const config = options.config ?? (await importPluginConfig(undefined, cwd));
  const merged = merge(config.manifest.base, config.manifest[env] ?? {});
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, 'manifest.json'), `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  return merged;
}
