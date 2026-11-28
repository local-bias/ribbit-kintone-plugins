import { CDN_ORIGIN, type ManifestResources, type PluginConfigModule, type PluginManifest } from './types';

export type AssetKind = 'js' | 'css';
export type ManifestSection = 'desktop' | 'mobile' | 'config';

const SECTIONS: readonly ManifestSection[] = ['desktop', 'mobile', 'config'];

export function assertValidVersion(version: string): string {
  if (!/^\d{1,9}(?:\.\d{1,9}){0,2}$/.test(version)) {
    throw new Error(`プラグインのバージョン形式が不正です（kintone仕様外）: "${version}"`);
  }
  return version;
}

export function assertValidKey(key: string): string {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) {
    throw new Error(`配布キーの形式が不正です: "${key}"`);
  }
  return key;
}

export function assertValidPluginId(pluginId: string): string {
  if (!/^[a-p]{32}$/.test(pluginId)) {
    throw new Error(`プラグインIDの形式が不正です（a-p 32文字）: "${pluginId}"`);
  }
  return pluginId;
}

function mergeResources(
  base?: ManifestResources,
  override?: ManifestResources
): ManifestResources | undefined {
  if (!base && !override) {
    return undefined;
  }
  const js = [...(base?.js ?? []), ...(override?.js ?? [])];
  const css = [...(base?.css ?? []), ...(override?.css ?? [])];
  const merged: ManifestResources = {};
  if (js.length > 0) merged.js = js;
  if (css.length > 0) merged.css = css;
  return merged;
}

function mergeManifest(base: PluginManifest, env?: Partial<PluginManifest>): PluginManifest {
  const desktop = mergeResources(base.desktop, env?.desktop);
  const mobile = mergeResources(base.mobile, env?.mobile);
  const configRes = mergeResources(base.config, env?.config);
  const config =
    base.config || env?.config
      ? {
          ...base.config,
          ...env?.config,
          ...(configRes ?? {}),
        }
      : undefined;

  return {
    ...base,
    ...env,
    ...(desktop ? { desktop } : {}),
    ...(mobile ? { mobile } : {}),
    ...(config ? { config } : {}),
  };
}

function isSharedCommonAsset(url: string): boolean {
  const parsed = URL.parse(url);
  return parsed?.origin === CDN_ORIGIN && /^\/common\//.test(parsed.pathname);
}

function collectSectionUrls(manifest: PluginManifest): Array<{
  section: ManifestSection;
  kind: AssetKind;
  url: string;
}> {
  const entries: Array<{ section: ManifestSection; kind: AssetKind; url: string }> = [];
  for (const section of SECTIONS) {
    const res = manifest[section];
    if (!res) continue;
    for (const url of res.js ?? []) {
      entries.push({ section, kind: 'js', url });
    }
    for (const url of res.css ?? []) {
      entries.push({ section, kind: 'css', url });
    }
  }
  return entries;
}

/**
 * 1つの plugin.config.mjs から通常版 / バージョン固定版 / スタンドアローン版の
 * 3種類の manifest.json を生成し、それぞれの不変条件を検証する。
 */
export function buildVariantManifests(params: {
  config: PluginConfigModule;
  key: string;
  availableLocalAssets: ReadonlySet<string>;
}): {
  version: string;
  prod: PluginManifest;
  pinned: PluginManifest;
  standalone: PluginManifest;
  assetFiles: string[];
} {
  const { config, availableLocalAssets } = params;
  const key = assertValidKey(params.key);
  const version = assertValidVersion(String(config.manifest.base.version ?? ''));

  const prod = mergeManifest(config.manifest.base, config.manifest.prod);
  const standalone = mergeManifest(config.manifest.base, config.manifest.standalone);

  // 1. 通常版（prod）の検証: 外部参照は `${CDN_ORIGIN}/${key}/...` または `${CDN_ORIGIN}/common/...` のみ許可
  const prodEntries = collectSectionUrls(prod);
  const expectedAssetFiles = new Set<string>();
  const keyPrefix = `${CDN_ORIGIN}/${key}/`;

  for (const { section, kind, url } of prodEntries) {
    if (url.startsWith(keyPrefix)) {
      const fileName = url.slice(keyPrefix.length);
      if (!/^(?:desktop|config)\.(?:js|css)$/.test(fileName)) {
        throw new Error(`通常版 ${section}.${kind} のファイル名が不正です: ${url}`);
      }
      if (!availableLocalAssets.has(fileName)) {
        throw new Error(
          `通常版 ${section}.${kind} が参照するビルド成果物が見つかりません: ${fileName}`
        );
      }
      expectedAssetFiles.add(fileName);
    } else if (!isSharedCommonAsset(url)) {
      throw new Error(`通常版 ${section}.${kind} に許可されていないURLが含まれます: ${url}`);
    }
  }
  if (expectedAssetFiles.size === 0) {
    throw new Error(`通常版マニフェストに ${keyPrefix}* の参照が1つもありません`);
  }

  // 2. バージョン固定版（pinned）を生成: common/* を含めず、/${key}/${version}/... のみを参照する
  const pinnedBase: PluginManifest = {
    ...config.manifest.base,
    desktop: undefined,
    mobile: undefined,
    config: config.manifest.base.config
      ? {
          html: config.manifest.base.config.html,
          required_params: config.manifest.base.config.required_params,
        }
      : undefined,
  };
  const pinnedSectionOverrides: Partial<PluginManifest> = {};
  for (const section of SECTIONS) {
    const prodRes = prod[section];
    if (!prodRes) continue;
    const js = (prodRes.js ?? [])
      .filter((u) => u.startsWith(keyPrefix))
      .map((u) => `${CDN_ORIGIN}/${key}/${version}/${u.slice(keyPrefix.length)}`);
    const css = (prodRes.css ?? [])
      .filter((u) => u.startsWith(keyPrefix))
      .map((u) => `${CDN_ORIGIN}/${key}/${version}/${u.slice(keyPrefix.length)}`);
    if (section === 'config') {
      pinnedSectionOverrides.config = {
        ...pinnedBase.config,
        ...(js.length > 0 ? { js } : {}),
        ...(css.length > 0 ? { css } : {}),
      };
    } else if (js.length > 0 || css.length > 0) {
      pinnedSectionOverrides[section] = {
        ...(js.length > 0 ? { js } : {}),
        ...(css.length > 0 ? { css } : {}),
      };
    }
  }
  const pinned = mergeManifest(pinnedBase, pinnedSectionOverrides);

  // pinned の不変条件検証
  const pinnedPrefix = `${CDN_ORIGIN}/${key}/${version}/`;
  for (const { section, kind, url } of collectSectionUrls(pinned)) {
    if (!url.startsWith(pinnedPrefix)) {
      throw new Error(`バージョン固定版 ${section}.${kind} に固定URL以外が混入しています: ${url}`);
    }
  }

  // 3. スタンドアローン版（standalone）の検証: 外部 URL (http/https) が 0 件かつローカルファイルが存在すること
  const standaloneEntries = collectSectionUrls(standalone);
  if (standaloneEntries.length === 0) {
    throw new Error('スタンドアローン版マニフェストに JS/CSS 定義がありません');
  }
  for (const { section, kind, url } of standaloneEntries) {
    if (/^https?:\/\//i.test(url)) {
      throw new Error(
        `スタンドアローン版 ${section}.${kind} に外部 URL が含まれています: ${url}`
      );
    }
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:js|css)$/.test(url)) {
      throw new Error(`スタンドアローン版 ${section}.${kind} のローカルパスが不正です: ${url}`);
    }
    if (!availableLocalAssets.has(url)) {
      throw new Error(
        `スタンドアローン版 ${section}.${kind} が参照するファイルが存在しません: ${url}`
      );
    }
  }

  return {
    version,
    prod,
    pinned,
    standalone,
    assetFiles: [...expectedAssetFiles].sort(),
  };
}
