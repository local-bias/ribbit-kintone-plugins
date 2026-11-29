export const CDN_ORIGIN = 'https://kintone-plugin.konomi.app';

export type ManifestResources = {
  js?: string[];
  css?: string[];
};

export type PluginManifest = {
  manifest_version: 1;
  version: string | number;
  type: 'APP';
  name: Record<string, string>;
  description?: Record<string, string>;
  icon: string;
  homepage_url?: Record<string, string>;
  desktop?: ManifestResources;
  mobile?: ManifestResources;
  config?: ManifestResources & {
    html?: string;
    required_params?: string[];
  };
};

export type PluginConfigModule = {
  id: string;
  server?: {
    port?: number;
  };
  manifest: {
    base: PluginManifest;
    dev?: Partial<PluginManifest>;
    prod?: Partial<PluginManifest>;
    standalone?: Partial<PluginManifest>;
  };
};

export type PluginEdition = 'oss' | 'plus';

export type ReleaseAppConfig = {
  /** CDN / R2 で使用する配布キー（例: smart-view-plus） */
  key: string;
  /** 署名済み ZIP に期待する kintone プラグイン ID（a-p 32文字） */
  expectedPluginId: string;
  /** 通常版 ZIP（kintone-plugin-<key>.zip）を Static Assets へ公開するか（既定: true） */
  publishStandardZip?: boolean;
};

export type ReleaseAppConfigFile =
  | ReleaseAppConfig
  | {
      editions: Partial<Record<PluginEdition, ReleaseAppConfig>>;
    };

export type ReleaseNoteEntry = {
  version: string;
  /** YYYY-MM-DD 形式 */
  date: string;
  emoji?: string;
  content: string[];
  /** manifest / 設定HTML を変更し、利用者による ZIP 再読み込みが必要な場合は true */
  requiresZipReload?: boolean;
};

export type FileDigest = {
  sha256: string;
  size: number;
};

export type ReleaseJson = {
  schemaVersion: 1;
  key: string;
  version: string;
  releasedAt: string;
  sourceCommit: string;
  pluginId: string;
  publishStandardZip: boolean;
  notes: ReleaseNoteEntry;
  files: Record<string, FileDigest>;
};

export type ReleaseIndexEntry = {
  version: string;
  releasedAt: string;
  pluginId: string;
  notes: ReleaseNoteEntry;
  rolledBack?: boolean;
  artifacts: {
    standard: string;
    pinned: string;
    standalone: string;
  };
};

export type ReleaseIndexJson = {
  schemaVersion: 1;
  key: string;
  latest: string | null;
  versions: ReleaseIndexEntry[];
};

export type LatestStateEntry = {
  version: string;
  sourceCommit: string;
  releasedAt: string;
};

export type LatestStateJson = {
  schemaVersion: 1;
  updatedAt: string;
  releases: Record<string, LatestStateEntry>;
};

export type R2ListItem = {
  key: string;
  size: number;
  etag?: string;
};

export type R2PutMeta = {
  contentType?: string;
  cacheControl?: string;
};

export type ObjectStore = {
  readonly bucket: string;
  list(prefix: string): Promise<R2ListItem[]>;
  get(key: string): Promise<Buffer | null>;
  put(key: string, body: Buffer, meta?: R2PutMeta): Promise<void>;
};
