import { execFileSync } from 'node:child_process';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const directory = resolve('.plugin/dev-package');
const config = (await import(pathToFileURL(resolve('plugin.config.mjs')).href)).default;
const port = config.server?.port ?? 32767;
const desktop = {
  js: [`https://localhost:${port}/desktop.js`],
  css: [`https://localhost:${port}/desktop.css`],
};
const dev = {
  ...config.manifest.dev,
  desktop: { ...config.manifest.dev?.desktop, ...desktop },
  mobile: { ...config.manifest.dev?.mobile, ...desktop },
  config: {
    ...config.manifest.dev?.config,
    js: [`https://localhost:${port}/config.js`],
    css: [`https://localhost:${port}/config.css`],
  },
};

// 公開済みの k2 が使う .plugin/contents を、開発パッケージ専用の作業ディレクトリに分離する。
await rm(directory, { recursive: true, force: true });
await mkdir(resolve(directory, 'src'), { recursive: true });
await cp('src/contents', resolve(directory, 'src/contents'), { recursive: true });
await writeFile(
  resolve(directory, 'plugin.config.mjs'),
  `export default ${JSON.stringify({ ...config, manifest: { ...config.manifest, dev } })};\n`
);

const requireFromApp = createRequire(resolve('package.json'));
execFileSync(
  process.execPath,
  [requireFromApp.resolve('@konomi-app/k2/dist/plugin.js'), 'manifest', '--env', 'dev'],
  { cwd: directory, stdio: 'inherit' }
);
