export const ARCHIVE_FORMAT_VERSION = '1.0.0' as const;
export const ARCHIVE_FORMAT_MAJOR = 1 as const;
export const SQLITE_PAGE_SIZE = 4096 as const;

export const ARCHIVE_ROOT_FILES = {
  manifest: 'manifest.json',
  relations: 'relations.json',
  checksums: 'checksums.json',
  readme: 'README.md',
} as const;

export const getArchiveAppDir = (archiveAppId: string): string => `apps/${archiveAppId}`;

export const getArchiveAppFilePaths = (archiveAppId: string) => {
  const dir = getArchiveAppDir(archiveAppId);
  return {
    schema: `${dir}/schema.json`,
    sourceSchema: `${dir}/source-schema.json`,
    layout: `${dir}/layout.json`,
    views: `${dir}/views.json`,
    appSettings: `${dir}/app-settings.json`,
    actions: `${dir}/actions.json`,
    recordsSqlite: `${dir}/records.sqlite`,
    attachmentsDir: `${dir}/attachments`,
  } as const;
};

/**
 * 数値インデックスから安定したパッケージ内部アプリID（例: a001, a002, ...）を生成する。
 */
export const formatArchiveAppId = (index: number): string =>
  `a${String(index + 1).padStart(3, '0')}`;

/**
 * 数値インデックスから安定したリレーションID（例: r001, r002, ...）を生成する。
 */
export const formatRelationId = (index: number): string => `r${String(index + 1).padStart(3, '0')}`;

/**
 * 数値インデックスから安定した添付ファイル内部ID（例: att000001, ...）を生成する。
 */
export const formatAttachmentId = (index: number): string =>
  `att${String(index + 1).padStart(6, '0')}`;

export type ParsedFormatVersion = {
  major: number;
  minor: number;
  patch: number;
};

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

export const parseFormatVersion = (version: string): ParsedFormatVersion | null => {
  const match = SEMVER_RE.exec(version.trim());
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (
    !Number.isSafeInteger(major) ||
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(patch)
  ) {
    return null;
  }
  return { major, minor, patch };
};

export class UnsupportedFormatVersionError extends Error {
  readonly version: string;
  readonly supportedMajor: number;

  constructor(version: string, supportedMajor: number = ARCHIVE_FORMAT_MAJOR) {
    super(
      `Unsupported archive format version "${version}". This reader supports major version ${supportedMajor}.x.x.`
    );
    this.name = 'UnsupportedFormatVersionError';
    this.version = version;
    this.supportedMajor = supportedMajor;
  }
}

export const assertCompatibleFormatVersion = (version: string): ParsedFormatVersion => {
  const parsed = parseFormatVersion(version);
  if (!parsed || parsed.major !== ARCHIVE_FORMAT_MAJOR) {
    throw new UnsupportedFormatVersionError(version, ARCHIVE_FORMAT_MAJOR);
  }
  return parsed;
};
