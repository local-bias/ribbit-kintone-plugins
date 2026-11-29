import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReleaseNoteEntry } from './types';

/**
 * kintone プラグインのバージョン（1〜3セグメント）が機能追加リリース（major / minor）か判定する。
 * 例: "2", "1.7", "1.7.0", "2.0.0" -> true / "1.7.1", "9.0.1" -> false
 */
export function isFeatureReleaseVersion(version: string): boolean {
  const trimmed = version.trim();
  if (!/^\d{1,9}(?:\.\d{1,9}){0,2}$/.test(trimmed)) {
    return false;
  }
  const parts = trimmed.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.every((n) => n === 0)) {
    return false;
  }
  return parts.length < 3 || parts[2] === 0;
}

export function validateReleaseNotes(raw: unknown): ReleaseNoteEntry[] {
  if (!Array.isArray(raw)) {
    throw new Error('release-notes.json は配列である必要があります');
  }
  const seenVersions = new Set<string>();
  const validated: ReleaseNoteEntry[] = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') {
      throw new Error(`release-notes.json[${i}] はオブジェクトである必要があります`);
    }
    const record = item as Record<string, unknown>;
    const version = record.version;
    const date = record.date;
    const emoji = record.emoji;
    const content = record.content;
    const requiresZipReload = record.requiresZipReload;

    if (typeof version !== 'string' || !/^\d{1,9}(?:\.\d{1,9}){0,2}$/.test(version)) {
      throw new Error(`release-notes.json[${i}].version が不正です: ${String(version)}`);
    }
    if (seenVersions.has(version)) {
      throw new Error(`release-notes.json に重複したバージョンがあります: ${version}`);
    }
    seenVersions.add(version);

    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(
        `release-notes.json[${i}].date は YYYY-MM-DD 形式で指定してください: ${String(date)}`
      );
    }
    if (emoji !== undefined && (typeof emoji !== 'string' || emoji.trim().length === 0)) {
      throw new Error(`release-notes.json[${i}].emoji が不正です`);
    }
    if (
      !Array.isArray(content) ||
      content.length === 0 ||
      content.some((line) => typeof line !== 'string' || line.trim().length === 0)
    ) {
      throw new Error(
        `release-notes.json[${i}].content は空でない文字列配列である必要があります（version: ${version}）`
      );
    }
    if (requiresZipReload !== undefined && typeof requiresZipReload !== 'boolean') {
      throw new Error(`release-notes.json[${i}].requiresZipReload は boolean で指定してください`);
    }

    validated.push({
      version,
      date,
      ...(emoji !== undefined ? { emoji } : {}),
      content: content.map((line) => (line as string).trim()),
      ...(requiresZipReload !== undefined ? { requiresZipReload } : {}),
    });
  }

  return validated;
}

export async function loadReleaseNoteForVersion(
  appDir: string,
  targetVersion: string
): Promise<ReleaseNoteEntry> {
  const notesPath = join(appDir, 'release-notes.json');
  let rawText: string;
  try {
    rawText = await readFile(notesPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      throw new Error(
        `リリースノートが見つかりません: ${notesPath}（version ${targetVersion} の変更点を記載してください）`
      );
    }
    throw error;
  }

  const parsed: unknown = JSON.parse(rawText);
  const notes = validateReleaseNotes(parsed);
  const matched = notes.find((entry) => entry.version === targetVersion);
  if (!matched) {
    throw new Error(
      `${notesPath} に version "${targetVersion}" の記載がありません。公開前に変更点を追加してください。`
    );
  }
  return matched;
}
