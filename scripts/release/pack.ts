import { execFile } from 'node:child_process';
import { access, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { PluginManifest } from './types';

const run = promisify(execFile);

export type PluginInfo = {
  id: string;
  version: string;
};

export function resolveKintoneCliPath(rootDir = process.cwd()): string {
  const requireFromRoot = createRequire(join(rootDir, 'package.json'));
  return requireFromRoot.resolve('@kintone/cli/cli.js');
}

export async function inspectPluginZip(
  zipPath: string,
  cliPath = resolveKintoneCliPath()
): Promise<PluginInfo> {
  const { stdout } = await run(process.execPath, [
    cliPath,
    'plugin',
    'info',
    '--input',
    zipPath,
    '--format',
    'json',
  ]);
  const parsed = JSON.parse(stdout) as { id?: string; version?: string | number };
  if (!parsed.id || parsed.version === undefined || parsed.version === '') {
    throw new Error(`署名済み ZIP のメタデータを読み取れませんでした: ${zipPath}`);
  }
  return { id: parsed.id, version: String(parsed.version) };
}

export async function packPluginVariant(params: {
  manifest: PluginManifest;
  contentsDir: string;
  includeLocalAssets: boolean;
  localAssetFiles: readonly string[];
  privateKeyPath: string;
  outputZipPath: string;
  expectedPluginId: string;
  expectedVersion: string;
  cliPath?: string;
}): Promise<{ zipBuffer: Buffer; info: PluginInfo }> {
  const {
    manifest,
    contentsDir,
    includeLocalAssets,
    localAssetFiles,
    privateKeyPath,
    outputZipPath,
    expectedPluginId,
    expectedVersion,
  } = params;
  const cliPath = params.cliPath ?? resolveKintoneCliPath();

  await access(privateKeyPath).catch(() => {
    throw new Error(`配布鍵ファイルが見つかりません: ${privateKeyPath}`);
  });

  const stagingDir = await mkdtemp(join(tmpdir(), 'kintone-pack-variant-'));
  try {
    // manifest が参照するローカル必須ファイル（icon, config.html）をコピー
    const requiredLocal = [manifest.icon, manifest.config?.html].filter(
      (name): name is string => Boolean(name)
    );
    const filesToCopy = includeLocalAssets
      ? [...new Set([...requiredLocal, ...localAssetFiles])]
      : requiredLocal;

    for (const fileName of filesToCopy) {
      await copyFile(join(contentsDir, fileName), join(stagingDir, fileName));
    }

    const manifestPath = join(stagingDir, 'manifest.json');
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

    await mkdir(join(outputZipPath, '..'), { recursive: true });
    await run(
      process.execPath,
      [
        cliPath,
        'plugin',
        'pack',
        '--input',
        manifestPath,
        '--private-key',
        privateKeyPath,
        '--output',
        outputZipPath,
      ],
      {
        // @kintone/cli 1.22.6 は NODE_ENV=test で ZIP を出力しないため明示する
        env: { ...process.env, NODE_ENV: 'production' },
      }
    );

    const info = await inspectPluginZip(outputZipPath, cliPath);
    if (info.id !== expectedPluginId) {
      throw new Error(
        `プラグイン ID が期待値と一致しません（期待: ${expectedPluginId}, 実際: ${info.id}）。正しい配布鍵を指定しているか確認してください。`
      );
    }
    if (info.version !== expectedVersion) {
      throw new Error(
        `ZIP のバージョンが期待値と一致しません（期待: ${expectedVersion}, 実際: ${info.version}）`
      );
    }

    const zipBuffer = await readFile(outputZipPath);
    if (zipBuffer.length === 0) {
      throw new Error(`生成された ZIP が空です: ${outputZipPath}`);
    }
    return { zipBuffer, info };
  } finally {
    await rm(stagingDir, { recursive: true, force: true });
  }
}
