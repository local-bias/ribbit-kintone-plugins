import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

/**
 * Changesets (`changeset version`) で更新された各アプリの `package.json` の version を
 * `plugin.config.mjs` の `manifest.base.version` へ同期する。
 */
async function main(): Promise<void> {
  const appsDir = resolve(process.cwd(), 'apps');
  const entries = (await readdir(appsDir, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  let updatedCount = 0;

  for (const appName of entries) {
    const appDir = join(appsDir, appName);
    const pkgPath = join(appDir, 'package.json');
    const cfgPath = join(appDir, 'plugin.config.mjs');

    let pkgVersion: string | undefined;
    try {
      const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as { version?: string };
      pkgVersion = pkg.version;
    } catch {
      continue;
    }
    if (!pkgVersion) continue;

    let cfgText: string;
    try {
      cfgText = await readFile(cfgPath, 'utf8');
    } catch {
      continue;
    }

    const versionRegex = /(version:\s*['"])([^'"]+)(['"])/;
    const match = cfgText.match(versionRegex);
    if (!match || match[2] === pkgVersion) continue;

    const nextText = cfgText.replace(versionRegex, `$1${pkgVersion}$3`);
    await writeFile(cfgPath, nextText, 'utf8');
    updatedCount += 1;
    console.log(`🔄 ${appName}: plugin.config.mjs version ${match[2]} -> ${pkgVersion}`);
  }

  if (updatedCount === 0) {
    console.log('✅ 全アプリの plugin.config.mjs version は package.json と同期済みです');
  } else {
    console.log(`✅ ${updatedCount} 件の plugin.config.mjs を同期しました`);
  }
}

main().catch((error) => {
  console.error('❌', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
