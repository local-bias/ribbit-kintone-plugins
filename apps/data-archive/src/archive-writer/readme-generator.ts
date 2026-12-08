import type { ArchiveManifest } from '../archive-format';
import { HERITA_VIEWER_NAME, HERITA_VIEWER_URL } from '../lib/viewer';

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

/**
 * アーカイブ直下に同梱する README.md を生成する。
 */
export const generateArchiveReadme = (manifest: ArchiveManifest): string => {
  const lines: string[] = [
    '# kintone データアーカイブ',
    '',
    `- 形式バージョン: \`${manifest.formatVersion}\``,
    `- アーカイブID: \`${manifest.archiveId}\``,
    `- 作成日時: ${manifest.createdAt} (${manifest.timezone})`,
    `- 取得期間: ${manifest.startedAt} 〜 ${manifest.finishedAt}`,
    `- 取得元: ${manifest.source.origin}${manifest.source.guestSpaceId ? ` (ゲストスペース: ${manifest.source.guestSpaceId})` : ''}`,
    `- 実行ユーザー: ${manifest.source.executedBy.name} (${manifest.source.executedBy.code})`,
    `- 全体ステータス: \`${manifest.status}\``,
    '',
    '## 収録アプリ一覧',
    '',
    '| 内部ID | 元アプリID | アプリ名 | レコード件数 | 添付ファイル | 管理者権限 | ステータス |',
    '| --- | --- | --- | ---: | ---: | --- | --- |',
  ];

  for (const app of manifest.apps) {
    const safeAppName = app.appName.replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|');
    const attachmentSummary = app.includeAttachments
      ? `${app.attachmentSavedCount}/${app.attachmentCount} (${formatBytes(app.attachmentTotalBytes)})`
      : '対象外';
    const adminLabel =
      app.isAppAdmin === true
        ? 'あり'
        : app.isAppAdmin === false
          ? 'なし（欠落可能性あり）'
          : '不明';
    lines.push(
      `| \`${app.archiveAppId}\` | ${app.sourceAppId} | ${safeAppName} | ${app.exportedRecordCount} | ${attachmentSummary} | ${adminLabel} | \`${app.status}\` |`
    );
  }

  if (manifest.excludedApps.length > 0) {
    lines.push('', '## 未収録の関連アプリ', '');
    for (const ex of manifest.excludedApps) {
      lines.push(
        `- アプリID ${ex.sourceAppId}${ex.appName ? `（${ex.appName}）` : ''}: \`${ex.reason}\``
      );
    }
  }

  if (manifest.warnings.length > 0) {
    lines.push('', '## 警告', '');
    for (const warning of manifest.warnings) {
      lines.push(`- ${warning}`);
    }
  }

  lines.push(
    '',
    '## 閲覧方法',
    '',
    `- 専用ビューアー **${HERITA_VIEWER_NAME}**（<${HERITA_VIEWER_URL}>）に本 ZIP ファイルを読み込むことで、レコードの検索・関連レコード参照・添付ファイルのプレビューができます。`,
    `- ${HERITA_VIEWER_NAME} はブラウザ内だけで処理するため、アーカイブ内の業務データが外部サーバーへ送信されることはありません（オフライン用の単一 HTML 版も利用できます）。`,
    '- ビューアーを使わない場合でも、ZIP を展開して `apps/*/records.sqlite` を一般的な SQLite クライアントで直接参照できます。',
    '',
    '## 重要な注意事項',
    '',
    '- 本アーカイブは実行ユーザーの権限で読み取れた範囲のデータのみを収録しています。元の kintone のレコード・フィールド単位のアクセス権はアーカイブへ自動継承されません。',
    '- パッケージは無圧縮の ZIP 形式です。機密データの保管・暗号化・共有範囲の管理は利用者の責任で行ってください。',
    '- `checksums.json` は改変・破損の検出を支援しますが、法的真正性（タイムスタンプ・電子署名）や電子帳簿保存法等の法定保存要件を満たすものではありません。',
    '- 複数アプリにまたがる原子的スナップショットは保証されません。取得中に更新されたレコードがある場合は時点差が生じます。',
    '- `apps/*/records.sqlite` はオフライン閲覧・クラウド Range 読み取りのため ZIP 内に無圧縮（STORE）で格納されています。',
    ''
  );

  return lines.join('\n');
};
