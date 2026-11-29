import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { buildAppForEdition } from './build-app';
import {
  assertValidKey,
  assertValidPluginId,
  assertValidVersion,
  buildVariantManifests,
} from './manifest';
import { packPluginVariant } from './pack';
import { inferContentType, sha256Hex } from './r2-client';
import { loadReleaseNoteForVersion } from './release-notes';
import type {
  FileDigest,
  LatestStateJson,
  ObjectStore,
  PluginConfigModule,
  PluginEdition,
  ReleaseAppConfig,
  ReleaseAppConfigFile,
  ReleaseIndexJson,
  ReleaseJson,
} from './types';
import { type VerifyLiveOptions, verifyLiveRelease } from './verify-live';

const run = promisify(execFile);
const STATE_LATEST_KEY = 'state/latest.json';

export async function loadPluginConfig(
  appDir: string,
  edition?: PluginEdition
): Promise<PluginConfigModule> {
  const configPath = resolve(appDir, 'plugin.config.mjs');
  const prevEdition = process.env.PLUGIN_EDITION;
  if (edition) {
    process.env.PLUGIN_EDITION = edition;
  }
  try {
    const query = edition ? `?edition=${edition}&t=${Date.now()}` : `?t=${Date.now()}`;
    const mod = (await import(`${pathToFileURL(configPath).href}${query}`)) as {
      default: PluginConfigModule;
    };
    return mod.default;
  } finally {
    if (edition) {
      if (prevEdition === undefined) {
        delete process.env.PLUGIN_EDITION;
      } else {
        process.env.PLUGIN_EDITION = prevEdition;
      }
    }
  }
}

export async function loadReleaseAppConfig(
  appDir: string,
  overrides?: {
    edition?: PluginEdition;
    key?: string;
    expectedPluginId?: string;
    publishStandardZip?: boolean;
  }
): Promise<ReleaseAppConfig> {
  const configPath = resolve(appDir, 'release.config.json');
  let base: Partial<ReleaseAppConfig> = {};
  try {
    const parsed = JSON.parse(await readFile(configPath, 'utf8')) as ReleaseAppConfigFile;
    if ('editions' in parsed && parsed.editions) {
      const edition = overrides?.edition;
      if (!edition) {
        const available = Object.keys(parsed.editions).join(', ');
        throw new Error(
          `${configPath} は複数エディション定義です。--edition (${available}) を指定してください。`
        );
      }
      const selected = parsed.editions[edition];
      if (!selected) {
        throw new Error(`${configPath} にエディション "${edition}" の定義がありません。`);
      }
      base = selected;
    } else {
      base = parsed as Partial<ReleaseAppConfig>;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') throw error;
  }

  const key = overrides?.key ?? base.key;
  const expectedPluginId = overrides?.expectedPluginId ?? base.expectedPluginId;
  if (!key || !expectedPluginId) {
    throw new Error(
      `リリース設定が不足しています。${configPath} を配置するか、--key と --plugin-id を指定してください。`
    );
  }
  return {
    key: assertValidKey(key),
    expectedPluginId: assertValidPluginId(expectedPluginId),
    publishStandardZip: overrides?.publishStandardZip ?? base.publishStandardZip ?? true,
  };
}

export async function readGitContext(cwd: string): Promise<{
  commit: string;
  dirty: boolean;
}> {
  const [head, status] = await Promise.all([
    run('git', ['rev-parse', 'HEAD'], { cwd }),
    run('git', ['status', '--porcelain'], { cwd }),
  ]);
  return {
    commit: head.stdout.trim(),
    dirty: status.stdout.trim().length > 0,
  };
}

async function readJsonOrNull<T>(store: ObjectStore, key: string): Promise<T | null> {
  const buf = await store.get(key);
  if (!buf) return null;
  return JSON.parse(buf.toString('utf8')) as T;
}

export type ExecuteReleaseParams = {
  appDir: string;
  privateKeyPath: string;
  store: ObjectStore;
  edition?: PluginEdition;
  buildBeforeRelease?: boolean;
  overrides?: { key?: string; expectedPluginId?: string; publishStandardZip?: boolean };
  allowDirty?: boolean;
  dryRun?: boolean;
  deployCdn?: () => Promise<void>;
  verifyLive?: boolean;
  verifyLiveOptions?: VerifyLiveOptions;
  cliPath?: string;
  gitContext?: { commit: string; dirty: boolean };
  now?: Date;
};

export type ExecuteReleaseResult = {
  key: string;
  version: string;
  pluginId: string;
  dryRun: boolean;
  release: ReleaseJson;
  checkedUrls: string[];
};

export async function executeRelease(params: ExecuteReleaseParams): Promise<ExecuteReleaseResult> {
  const appDir = resolve(params.appDir);
  const git = params.gitContext ?? (await readGitContext(appDir));
  if (git.dirty && !params.allowDirty) {
    throw new Error(
      'Git の作業ディレクトリに未コミットの変更があります。コミットしてから公開してください。'
    );
  }

  const appConfig = await loadReleaseAppConfig(appDir, {
    ...params.overrides,
    edition: params.edition,
  });

  if (params.buildBeforeRelease) {
    await buildAppForEdition({
      appDir,
      edition: params.edition,
      key: appConfig.key,
    });
  }

  const pluginConfig = await loadPluginConfig(appDir, params.edition);

  const contentsDir = join(appDir, '.plugin', 'contents');
  let contentsEntries: string[];
  try {
    contentsEntries = await readdir(contentsDir);
  } catch {
    throw new Error(
      `ビルド成果物ディレクトリが見つかりません: ${contentsDir}（先に build:assets を実行してください）`
    );
  }

  const variants = buildVariantManifests({
    config: pluginConfig,
    key: appConfig.key,
    availableLocalAssets: new Set(contentsEntries),
  });

  // リリースノート検証（該当バージョンが無ければ公開中止）
  const releaseNote = await loadReleaseNoteForVersion(appDir, variants.version);

  // R2 不変性チェック（同版の release.json が既にあれば中止）
  const releasePrefix = `releases/${appConfig.key}/${variants.version}`;
  const releaseJsonKey = `${releasePrefix}/release.json`;
  const existing = await params.store.get(releaseJsonKey);
  if (existing !== null) {
    throw new Error(
      `R2 に同じ版が既に保管されています（${releaseJsonKey}）。やり直す場合は版番号を上げてください。`
    );
  }

  // 3種類の ZIP を 1 回のビルド成果物から生成し、プラグイン ID と版を照合する
  const workDir = await mkdtemp(join(tmpdir(), 'kintone-release-pack-'));
  try {
    const assetBuffers = new Map<string, Buffer>();
    for (const fileName of variants.assetFiles) {
      const buf = await readFile(join(contentsDir, fileName));
      if (buf.length === 0) {
        throw new Error(`ビルド成果物が空です: ${fileName}`);
      }
      assetBuffers.set(fileName, buf);
    }

    const [standardZip, pinnedZip, standaloneZip] = await Promise.all([
      packPluginVariant({
        manifest: variants.prod,
        contentsDir,
        includeLocalAssets: false,
        localAssetFiles: variants.assetFiles,
        privateKeyPath: params.privateKeyPath,
        outputZipPath: join(workDir, 'plugin.zip'),
        expectedPluginId: appConfig.expectedPluginId,
        expectedVersion: variants.version,
        cliPath: params.cliPath,
      }),
      packPluginVariant({
        manifest: variants.pinned,
        contentsDir,
        includeLocalAssets: false,
        localAssetFiles: variants.assetFiles,
        privateKeyPath: params.privateKeyPath,
        outputZipPath: join(workDir, 'plugin-pinned.zip'),
        expectedPluginId: appConfig.expectedPluginId,
        expectedVersion: variants.version,
        cliPath: params.cliPath,
      }),
      packPluginVariant({
        manifest: variants.standalone,
        contentsDir,
        includeLocalAssets: true,
        localAssetFiles: variants.assetFiles,
        privateKeyPath: params.privateKeyPath,
        outputZipPath: join(workDir, 'plugin-standalone.zip'),
        expectedPluginId: appConfig.expectedPluginId,
        expectedVersion: variants.version,
        cliPath: params.cliPath,
      }),
    ]);

    const filesToUpload = new Map<string, Buffer>([
      ...assetBuffers.entries(),
      ['plugin.zip', standardZip.zipBuffer],
      ['plugin-pinned.zip', pinnedZip.zipBuffer],
      ['plugin-standalone.zip', standaloneZip.zipBuffer],
    ]);

    const fileDigests: Record<string, FileDigest> = {};
    for (const [name, buf] of filesToUpload.entries()) {
      fileDigests[name] = { sha256: sha256Hex(buf), size: buf.length };
    }

    const releasedAt = (params.now ?? new Date()).toISOString();
    const releaseJson: ReleaseJson = {
      schemaVersion: 1,
      key: appConfig.key,
      version: variants.version,
      releasedAt,
      sourceCommit: git.commit,
      pluginId: appConfig.expectedPluginId,
      publishStandardZip: appConfig.publishStandardZip ?? true,
      notes: releaseNote,
      files: fileDigests,
    };

    if (params.dryRun) {
      return {
        key: appConfig.key,
        version: variants.version,
        pluginId: appConfig.expectedPluginId,
        dryRun: true,
        release: releaseJson,
        checkedUrls: [],
      };
    }

    // 1. 成果物をアップロード（release.json 以外）
    for (const [name, buf] of filesToUpload.entries()) {
      await params.store.put(`${releasePrefix}/${name}`, buf, {
        contentType: inferContentType(name),
      });
    }

    // 2. 最後に release.json をアップロード（原子性の確定点）
    await params.store.put(
      releaseJsonKey,
      Buffer.from(`${JSON.stringify(releaseJson, null, 2)}\n`, 'utf8'),
      { contentType: 'application/json; charset=utf-8' }
    );

    // 3. releases/<key>/index.json を更新
    const indexKey = `releases/${appConfig.key}/index.json`;
    const prevIndex = (await readJsonOrNull<ReleaseIndexJson>(params.store, indexKey)) ?? {
      schemaVersion: 1 as const,
      key: appConfig.key,
      latest: null,
      versions: [],
    };
    const nextIndex: ReleaseIndexJson = {
      schemaVersion: 1,
      key: appConfig.key,
      latest: variants.version,
      versions: [
        {
          version: variants.version,
          releasedAt,
          pluginId: appConfig.expectedPluginId,
          notes: releaseNote,
          artifacts: {
            standard: `${releasePrefix}/plugin.zip`,
            pinned: `${releasePrefix}/plugin-pinned.zip`,
            standalone: `${releasePrefix}/plugin-standalone.zip`,
          },
        },
        ...prevIndex.versions.filter((v) => v.version !== variants.version),
      ],
    };
    await params.store.put(
      indexKey,
      Buffer.from(`${JSON.stringify(nextIndex, null, 2)}\n`, 'utf8'),
      { contentType: 'application/json; charset=utf-8' }
    );

    // 4. state/latest.json を更新
    const prevLatest = (await readJsonOrNull<LatestStateJson>(params.store, STATE_LATEST_KEY)) ?? {
      schemaVersion: 1 as const,
      updatedAt: releasedAt,
      releases: {},
    };
    const nextLatest: LatestStateJson = {
      schemaVersion: 1,
      updatedAt: releasedAt,
      releases: {
        ...prevLatest.releases,
        [appConfig.key]: {
          version: variants.version,
          sourceCommit: git.commit,
          releasedAt,
        },
      },
    };
    await params.store.put(
      STATE_LATEST_KEY,
      Buffer.from(`${JSON.stringify(nextLatest, null, 2)}\n`, 'utf8'),
      { contentType: 'application/json; charset=utf-8' }
    );

    // 5. CDN 反映（指定されている場合）
    if (params.deployCdn) {
      await params.deployCdn();
    }

    // 6. 公開 URL の自動照合
    let checkedUrls: string[] = [];
    if (params.verifyLive) {
      const live = await verifyLiveRelease(releaseJson, {
        ...params.verifyLiveOptions,
        cliPath: params.cliPath,
      });
      checkedUrls = live.checkedUrls;
    }

    return {
      key: appConfig.key,
      version: variants.version,
      pluginId: appConfig.expectedPluginId,
      dryRun: false,
      release: releaseJson,
      checkedUrls,
    };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export type ExecuteRollbackParams = {
  key: string;
  targetVersion?: string;
  toLegacy?: boolean;
  store: ObjectStore;
  deployCdn?: () => Promise<void>;
  verifyLive?: boolean;
  verifyLiveOptions?: VerifyLiveOptions;
  cliPath?: string;
  now?: Date;
};

export async function executeRollback(params: ExecuteRollbackParams): Promise<{
  key: string;
  previousVersion: string | null;
  restoredVersion: string | null;
  toLegacy: boolean;
  checkedUrls: string[];
}> {
  const key = assertValidKey(params.key);
  if (Boolean(params.toLegacy) === Boolean(params.targetVersion)) {
    throw new Error('--version <版> または --to-legacy のどちらか一方を指定してください。');
  }

  const nowIso = (params.now ?? new Date()).toISOString();
  const prevLatest = (await readJsonOrNull<LatestStateJson>(params.store, STATE_LATEST_KEY)) ?? {
    schemaVersion: 1 as const,
    updatedAt: nowIso,
    releases: {},
  };
  const previousVersion = prevLatest.releases[key]?.version ?? null;
  const nextReleases = { ...prevLatest.releases };
  let targetRelease: ReleaseJson | null = null;

  if (params.toLegacy) {
    delete nextReleases[key];
  } else {
    const version = assertValidVersion(params.targetVersion as string);
    const releaseKey = `releases/${key}/${version}/release.json`;
    targetRelease = await readJsonOrNull<ReleaseJson>(params.store, releaseKey);
    if (!targetRelease) {
      throw new Error(`差し戻し先の版が R2 に見つかりません: ${releaseKey}`);
    }
    nextReleases[key] = {
      version,
      sourceCommit: targetRelease.sourceCommit,
      releasedAt: targetRelease.releasedAt,
    };
  }

  await params.store.put(
    STATE_LATEST_KEY,
    Buffer.from(
      `${JSON.stringify({ schemaVersion: 1, updatedAt: nowIso, releases: nextReleases }, null, 2)}\n`,
      'utf8'
    ),
    { contentType: 'application/json; charset=utf-8' }
  );

  // index.json の latest ポインタと撤回済み（rolledBack）フラグを同期する
  const indexKey = `releases/${key}/index.json`;
  const prevIndex = await readJsonOrNull<ReleaseIndexJson>(params.store, indexKey);
  if (prevIndex) {
    const compareNumericVersionDesc = (a: string, b: string): number => {
      const partsA = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
      const partsB = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
      const len = Math.max(partsA.length, partsB.length);
      for (let i = 0; i < len; i++) {
        const diff = (partsB[i] ?? 0) - (partsA[i] ?? 0);
        if (diff !== 0) return diff;
      }
      return 0;
    };

    const nextVersions = prevIndex.versions.map((entry) => {
      if (params.toLegacy) {
        return { ...entry, rolledBack: true };
      }
      const target = params.targetVersion as string;
      if (compareNumericVersionDesc(entry.version, target) < 0) {
        return { ...entry, rolledBack: true };
      }
      if (compareNumericVersionDesc(entry.version, target) === 0 && entry.rolledBack) {
        const { rolledBack: _removed, ...rest } = entry;
        return rest;
      }
      return entry;
    });

    const nextIndex: ReleaseIndexJson = {
      ...prevIndex,
      latest: params.toLegacy ? null : (params.targetVersion ?? null),
      versions: nextVersions,
    };
    await params.store.put(
      indexKey,
      Buffer.from(`${JSON.stringify(nextIndex, null, 2)}\n`, 'utf8'),
      { contentType: 'application/json; charset=utf-8' }
    );
  }

  if (params.deployCdn) {
    await params.deployCdn();
  }

  let checkedUrls: string[] = [];
  if (params.verifyLive && targetRelease) {
    const live = await verifyLiveRelease(targetRelease, {
      ...params.verifyLiveOptions,
      cliPath: params.cliPath,
    });
    checkedUrls = live.checkedUrls;
  }

  return {
    key,
    previousVersion,
    restoredVersion: params.toLegacy ? null : (params.targetVersion ?? null),
    toLegacy: Boolean(params.toLegacy),
    checkedUrls,
  };
}
