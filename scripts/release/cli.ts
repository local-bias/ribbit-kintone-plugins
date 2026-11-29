import { spawn } from 'node:child_process';
import { access, appendFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { auditWorkspaceApps } from './audit';
import { buildAppForEdition } from './build-app';
import { executeRelease, executeRollback, loadPluginConfig, loadReleaseAppConfig } from './engine';
import { buildVariantManifests } from './manifest';
import { createR2ObjectStore } from './r2-client';
import { isFeatureReleaseVersion, loadReleaseNoteForVersion } from './release-notes';
import type { PluginEdition } from './types';

function runPnpmCommand(cwd: string, args: string[]): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('pnpm', args, { cwd, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        reject(new Error(`pnpm ${args.join(' ')} が終了コード ${code} で失敗しました`));
      }
    });
  });
}

function getFlag(argv: string[], name: string): string | undefined {
  const idx = argv.indexOf(name);
  if (idx === -1) return undefined;
  return argv[idx + 1];
}

function hasFlag(argv: string[], name: string): boolean {
  return argv.includes(name);
}

function parseEdition(value: string | undefined): PluginEdition | undefined {
  if (!value) return undefined;
  if (value === 'oss' || value === 'plus') return value;
  throw new Error(`--edition は oss または plus を指定してください: "${value}"`);
}

function printUsage(): void {
  console.log(`使い方:
  pnpm release:audit    [--root <dir>]
  pnpm release:build    --app <appDir> [--edition oss|plus] [--key <key>]
  pnpm release:check    --app <appDir> [--edition oss|plus] [--key <key>] [--plugin-id <id>]
  pnpm release:plugin   --app <appDir> (--private-key <ppk> | --ppk-dir <dir>) [--edition oss|plus] [--build] [--key <key>] [--plugin-id <id>] [--cdn-dir <dir>] [--dry-run] [--skip-verify] [--allow-dirty]
  pnpm release:rollback --key <key> (--version <ver> | --to-legacy) [--cdn-dir <dir>] [--skip-verify]
`);
}

async function resolvePrivateKeyFromDir(
  ppkDir: string,
  key: string,
  expectedPluginId: string
): Promise<string> {
  const dir = resolve(ppkDir);
  const candidates = [
    join(dir, `${key}.ppk`),
    join(dir, `${expectedPluginId}.ppk`),
    join(dir, `${key}`, 'private.ppk'),
    join(dir, `${expectedPluginId}`, 'private.ppk'),
    join(dir, 'private.ppk'),
  ];
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // 次の候補を確認
    }
  }
  throw new Error(
    `--ppk-dir "${dir}" に秘密鍵が見つかりません（検索候補: ${key}.ppk, ${expectedPluginId}.ppk）`
  );
}

async function main(): Promise<void> {
  const [command, ...argv] = process.argv.slice(2);
  if (!command || command === '--help' || command === '-h') {
    printUsage();
    return;
  }

  if (command === 'audit') {
    const rootDir = resolve(getFlag(argv, '--root') ?? process.cwd());
    const result = await auditWorkspaceApps(rootDir);
    if (result.issues.length > 0) {
      for (const issue of result.issues) {
        console.error(`❌ [${issue.app}] ${issue.message}`);
      }
      throw new Error(`ワークスペース監査で ${result.issues.length} 件の問題が検出されました`);
    }
    console.log(
      `✅ ワークスペース監査 OK: ${result.entries.length} 件の配布ターゲット（キー重複なし / ポート重複なし / standalone 外部URL 0件）`
    );
    return;
  }

  if (command === 'build') {
    const appDir = getFlag(argv, '--app');
    if (!appDir) throw new Error('--app <appDir> を指定してください');
    const edition = parseEdition(getFlag(argv, '--edition'));
    const result = await buildAppForEdition({
      appDir,
      edition,
      key: getFlag(argv, '--key'),
    });
    console.log(`✅ ビルド完了 (${result.edition}): ${result.outDir}`);
    return;
  }

  if (command === 'check') {
    const appDir = getFlag(argv, '--app');
    if (!appDir) throw new Error('--app <appDir> を指定してください');
    const resolvedApp = resolve(appDir);
    const edition = parseEdition(getFlag(argv, '--edition'));
    const appConfig = await loadReleaseAppConfig(resolvedApp, {
      edition,
      key: getFlag(argv, '--key'),
      expectedPluginId: getFlag(argv, '--plugin-id'),
    });
    const pluginConfig = await loadPluginConfig(resolvedApp, edition);
    const entries = await readdir(join(resolvedApp, '.plugin', 'contents'));
    const variants = buildVariantManifests({
      config: pluginConfig,
      key: appConfig.key,
      availableLocalAssets: new Set(entries),
    });
    const note = await loadReleaseNoteForVersion(resolvedApp, variants.version);
    console.log(
      `✅ 事前チェック OK: ${appConfig.key}@${variants.version} (${variants.assetFiles.join(', ')}) / リリースノート ${note.date} (${note.content.length} 件)`
    );
    return;
  }

  if (command === 'release') {
    const appDir = getFlag(argv, '--app');
    const explicitKeyPath = getFlag(argv, '--private-key');
    const ppkDir = getFlag(argv, '--ppk-dir');
    if (!appDir || (!explicitKeyPath && !ppkDir)) {
      throw new Error(
        '--app <appDir> と、--private-key <ppk> または --ppk-dir <dir> を指定してください'
      );
    }
    const edition = parseEdition(getFlag(argv, '--edition'));
    const keyOverride = getFlag(argv, '--key');
    const pluginIdOverride = getFlag(argv, '--plugin-id');
    const resolvedAppConfig = await loadReleaseAppConfig(resolve(appDir), {
      edition,
      key: keyOverride,
      expectedPluginId: pluginIdOverride,
    });
    const privateKeyPath = explicitKeyPath
      ? resolve(explicitKeyPath)
      : await resolvePrivateKeyFromDir(
          ppkDir as string,
          resolvedAppConfig.key,
          resolvedAppConfig.expectedPluginId
        );

    const cdnDir = getFlag(argv, '--cdn-dir');
    const dryRun = hasFlag(argv, '--dry-run');
    const skipVerify = hasFlag(argv, '--skip-verify');
    const allowDirty = hasFlag(argv, '--allow-dirty');
    const buildBeforeRelease = hasFlag(argv, '--build');

    const store = createR2ObjectStore();
    const result = await executeRelease({
      appDir,
      privateKeyPath,
      store,
      edition,
      buildBeforeRelease,
      overrides: {
        key: keyOverride,
        expectedPluginId: pluginIdOverride,
      },
      allowDirty,
      dryRun,
      deployCdn: cdnDir
        ? () => runPnpmCommand(resolve(cdnDir), ['run', 'deploy:from-r2'])
        : undefined,
      verifyLive: Boolean(cdnDir) && !skipVerify,
    });

    if (result.dryRun) {
      console.log(
        `📝 dry-run 完了: ${result.key}@${result.version} (pluginId=${result.pluginId}) — 3種 ZIP の署名照合 OK（R2 へのアップロードは未実行）`
      );
      return;
    }

    console.log(`✅ 公開完了: ${result.key}@${result.version} (pluginId=${result.pluginId})`);
    if (edition !== 'plus' && isFeatureReleaseVersion(result.version)) {
      const reminder =
        '機能追加リリース（minor / major）です。必要に応じて media-v3 の記事本文・features・qa・動画・多言語翻訳（zh-TW 等）の更新を確認してください。';
      console.log(`📣 ${reminder}`);
      if (process.env.GITHUB_ACTIONS === 'true') {
        console.log(
          `::notice title=media-v3 更新確認 (${result.key}@${result.version})::${reminder}`
        );
      }
      if (process.env.GITHUB_STEP_SUMMARY) {
        try {
          await appendFile(
            process.env.GITHUB_STEP_SUMMARY,
            `\n### 📣 media-v3 更新確認 (${result.key}@${result.version})\n\n${reminder}\n`,
            'utf8'
          );
        } catch (error) {
          console.warn(
            `⚠️ GITHUB_STEP_SUMMARY への追記に失敗しましたが、公開処理は完了しています: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    }
    if (result.checkedUrls.length > 0) {
      console.log(`🔍 公開 URL 照合済み (${result.checkedUrls.length} 件):`);
      for (const url of result.checkedUrls) {
        console.log(`   - ${url}`);
      }
    } else if (!cdnDir) {
      console.log(
        'ℹ️ --cdn-dir が未指定のため R2 保管のみ完了しました。CDN 反映は kintone-plugin-admin/assets-pages で pnpm deploy:from-r2 を実行してください。'
      );
    }
    return;
  }

  if (command === 'rollback') {
    const key = getFlag(argv, '--key');
    if (!key) throw new Error('--key <key> を指定してください');
    const targetVersion = getFlag(argv, '--version');
    const toLegacy = hasFlag(argv, '--to-legacy');
    const cdnDir = getFlag(argv, '--cdn-dir');
    const skipVerify = hasFlag(argv, '--skip-verify');

    const store = createR2ObjectStore();
    const result = await executeRollback({
      key,
      targetVersion,
      toLegacy,
      store,
      deployCdn: cdnDir
        ? () => runPnpmCommand(resolve(cdnDir), ['run', 'deploy:from-r2'])
        : undefined,
      verifyLive: Boolean(cdnDir) && !skipVerify && !toLegacy,
    });

    console.log(
      `⏪ 差し戻し完了: ${result.key} (${result.previousVersion ?? 'legacy'} → ${result.toLegacy ? 'legacy' : result.restoredVersion})`
    );
    return;
  }

  throw new Error(`不明なサブコマンドです: ${command}`);
}

main().catch((error) => {
  console.error('❌', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
