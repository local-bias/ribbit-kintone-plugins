import { access, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadPluginConfig, loadReleaseAppConfig } from './engine';
import { buildVariantManifests } from './manifest';
import type { PluginEdition, ReleaseAppConfigFile } from './types';

export type AuditIssue = {
  app: string;
  severity: 'error' | 'warning';
  message: string;
};

export type AuditedEntry = {
  app: string;
  edition?: PluginEdition;
  key: string;
  pluginId: string;
  version: string;
  port?: number;
};

export type AuditResult = {
  entries: AuditedEntry[];
  issues: AuditIssue[];
};

const ALL_POSSIBLE_LOCAL_ASSETS = new Set([
  'desktop.js',
  'desktop.css',
  'config.js',
  'config.css',
]);

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * ワークスペース配下の全プラグイン（apps/*）を走査し、以下を検証する:
 * - 配布キー（key）の重複がないこと
 * - 開発サーバーポート（server.port）の重複がないこと
 * - 別アプリ間で kintone プラグイン ID が重複していないこと
 * - 全エディションの通常版 / バージョン固定版 / スタンドアローン版マニフェストが不変条件を満たすこと
 *   （特に standalone に https:// URL が 0 件であること）
 */
export async function auditWorkspaceApps(rootDir: string): Promise<AuditResult> {
  const appsRoot = resolve(rootDir, 'apps');
  const appDirs = (await readdir(appsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const entries: AuditedEntry[] = [];
  const issues: AuditIssue[] = [];

  const seenKeys = new Map<string, string>();
  const seenPorts = new Map<number, string>();
  const seenPluginIds = new Map<string, { app: string; key: string }>();

  for (const appName of appDirs) {
    const appDir = join(appsRoot, appName);
    const configPath = join(appDir, 'plugin.config.mjs');
    const releaseCfgPath = join(appDir, 'release.config.json');

    if (!(await exists(configPath))) {
      issues.push({
        app: appName,
        severity: 'error',
        message: 'plugin.config.mjs が見つかりません',
      });
      continue;
    }

    if (!(await exists(releaseCfgPath))) {
      issues.push({
        app: appName,
        severity: 'error',
        message: 'release.config.json が見つかりません',
      });
      continue;
    }

    let rawReleaseCfg: ReleaseAppConfigFile;
    try {
      rawReleaseCfg = JSON.parse(await readFile(releaseCfgPath, 'utf8')) as ReleaseAppConfigFile;
    } catch (error) {
      issues.push({
        app: appName,
        severity: 'error',
        message: `release.config.json の読み込みに失敗しました: ${error instanceof Error ? error.message : String(error)}`,
      });
      continue;
    }

    const editions: Array<PluginEdition | undefined> =
      'editions' in rawReleaseCfg && rawReleaseCfg.editions
        ? (Object.keys(rawReleaseCfg.editions) as PluginEdition[])
        : [undefined];

    let recordedPortForApp = false;

    for (const edition of editions) {
      const label = edition ? `${appName} (${edition})` : appName;
      try {
        const appConfig = await loadReleaseAppConfig(appDir, { edition });
        const pluginConfig = await loadPluginConfig(appDir, edition);
        const variants = buildVariantManifests({
          config: pluginConfig,
          key: appConfig.key,
          availableLocalAssets: ALL_POSSIBLE_LOCAL_ASSETS,
        });

        const port = pluginConfig.server?.port;
        entries.push({
          app: appName,
          edition,
          key: appConfig.key,
          pluginId: appConfig.expectedPluginId,
          version: variants.version,
          port,
        });

        const prevKeyOwner = seenKeys.get(appConfig.key);
        if (prevKeyOwner) {
          issues.push({
            app: label,
            severity: 'error',
            message: `配布キー "${appConfig.key}" が ${prevKeyOwner} と重複しています`,
          });
        } else {
          seenKeys.set(appConfig.key, label);
        }

        const prevIdOwner = seenPluginIds.get(appConfig.expectedPluginId);
        if (prevIdOwner && prevIdOwner.app !== appName) {
          issues.push({
            app: label,
            severity: 'error',
            message: `プラグイン ID "${appConfig.expectedPluginId}" が別アプリ ${prevIdOwner.app} (${prevIdOwner.key}) と重複しています`,
          });
        } else if (!prevIdOwner) {
          seenPluginIds.set(appConfig.expectedPluginId, { app: appName, key: appConfig.key });
        }

        if (port !== undefined && !recordedPortForApp) {
          recordedPortForApp = true;
          const prevPortOwner = seenPorts.get(port);
          if (prevPortOwner) {
            issues.push({
              app: appName,
              severity: 'error',
              message: `開発サーバーポート ${port} が ${prevPortOwner} と重複しています`,
            });
          } else {
            seenPorts.set(port, appName);
          }
        }
      } catch (error) {
        issues.push({
          app: label,
          severity: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  return { entries, issues };
}
