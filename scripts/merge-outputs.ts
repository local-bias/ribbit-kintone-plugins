import { execFile } from 'node:child_process';
import { access, copyFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { promisify } from 'node:util';

const APPS_DIR = join(process.cwd(), 'apps');

const PUBLIC_DIR = join(process.cwd(), 'public');
const requireFromRoot = createRequire(join(process.cwd(), 'package.json'));
const cli = requireFromRoot.resolve('@kintone/cli/cli.js');
const run = promisify(execFile);

const TARGET_FILES = [
  {
    src: '.plugin/plugin.zip',
    dst: ({ appName }) => `kintone-plugin-${appName}.zip`,
  },
  {
    src: '.plugin/contents/desktop.js',
    dst: `desktop.js`,
  },
  {
    src: '.plugin/contents/desktop.css',
    dst: `desktop.css`,
  },
  {
    src: '.plugin/contents/config.js',
    dst: `config.js`,
  },
  {
    src: '.plugin/contents/config.css',
    dst: `config.css`,
  },
] as const satisfies { src: string; dst: string | ((params: { appName: string }) => string) }[];

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const appFolders = await readdir(APPS_DIR);
  for (const appName of appFolders) {
    const appPath = join(APPS_DIR, appName);
    const statResult = await stat(appPath);
    if (!statResult.isDirectory()) {
      continue;
    }

    const pluginZipPath = join(appPath, '.plugin/plugin.zip');
    if (!(await fileExists(pluginZipPath))) {
      continue;
    }

    const { stdout } = await run(process.execPath, [
      cli,
      'plugin',
      'info',
      '--input',
      pluginZipPath,
      '--format',
      'json',
    ]);
    const { version } = JSON.parse(stdout) as { version?: string | number };
    if (version === undefined || version === '') {
      throw new Error(`署名済み ZIP のバージョンを取得できません: ${appName}`);
    }

    const publicAppDir = join(PUBLIC_DIR, appName);
    await mkdir(publicAppDir, { recursive: true });
    for (const { src, dst } of TARGET_FILES) {
      const srcPath = join(appPath, src);
      if (await fileExists(srcPath)) {
        const dest = join(publicAppDir, typeof dst === 'function' ? dst({ appName }) : dst);
        await copyFile(srcPath, dest);
      }
    }
    await writeFile(join(publicAppDir, 'version'), String(version));
    console.log(`🚚 Plugin files have been copied: ${appName}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
