import type { ArchiveManifest, CollectionAccessScope } from '@herita/archive-format';
import { HERITA_VIEWER_NAME, HERITA_VIEWER_URL } from '../lib/viewer';

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const formatAccessScope = (scope: CollectionAccessScope): string => {
  switch (scope) {
    case 'full':
      return '全件権限（管理者）';
    case 'scoped':
      return '制限付き権限（欠落可能性あり）';
    case 'unknown':
      return '不明';
  }
};

/**
 * アーカイブ直下に同梱する README.md を生成する。
 */
export const generateArchiveReadme = (manifest: ArchiveManifest): string => {
  const executedById = manifest.source.executedBy.code ?? manifest.source.executedBy.id;
  const lines: string[] = [
    '# kintone データアーカイブ（herita 形式）',
    '',
    `- 形式バージョン: \`${manifest.formatVersion}\``,
    `- アーカイブID: \`${manifest.archiveId}\``,
    `- 作成日時: ${manifest.createdAt} (${manifest.timezone})`,
    `- 取得期間: ${manifest.startedAt} 〜 ${manifest.finishedAt}`,
    `- 取得元: ${manifest.source.origin}${manifest.source.namespace ? ` (名前空間/ゲストスペース: ${manifest.source.namespace})` : ''}`,
    `- 実行アカウント: ${manifest.source.executedBy.name} (${executedById})`,
    `- 全体ステータス: \`${manifest.status}\``,
    '',
    '## 収録コレクション一覧',
    '',
    '| 内部ID | 元アプリID | 名称 | レコード件数 | 添付ファイル | 権限スコープ | ステータス |',
    '| --- | --- | --- | ---: | ---: | --- | --- |',
  ];

  for (const col of manifest.collections) {
    const safeName = col.name.replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|');
    const attachmentSummary = col.includeAttachments
      ? `${col.attachmentSavedCount}/${col.attachmentCount} (${formatBytes(col.attachmentTotalBytes)})`
      : '対象外';
    lines.push(
      `| \`${col.archiveCollectionId}\` | ${col.sourceCollectionId} | ${safeName} | ${col.exportedRecordCount} | ${attachmentSummary} | ${formatAccessScope(col.accessScope)} | \`${col.status}\` |`
    );
  }

  if (manifest.excludedCollections.length > 0) {
    lines.push('', '## 未収録の関連コレクション', '');
    for (const ex of manifest.excludedCollections) {
      lines.push(
        `- アプリID ${ex.sourceCollectionId}${ex.name ? `（${ex.name}）` : ''}: \`${ex.reason}\``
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
    '- ビューアーを使わない場合でも、ZIP を展開して `collections/*/records.sqlite` を一般的な SQLite クライアントで直接参照できます。',
    '',
    '## 重要な注意事項',
    '',
    '- 本アーカイブは実行アカウントの権限で読み取れた範囲のデータのみを収録しています。元の kintone のレコード・フィールド単位のアクセス権はアーカイブへ自動継承されません。',
    '- パッケージは無圧縮の ZIP 形式です。機密データの保管・暗号化・共有範囲の管理は利用者の責任で行ってください。',
    '- `checksums.json` は改変・破損の検出を支援しますが、法的真正性（タイムスタンプ・電子署名）や電子帳簿保存法等の法定保存要件を満たすものではありません。',
    '- 複数アプリにまたがる原子的スナップショットは保証されません。取得中に更新されたレコードがある場合は時点差が生じます。',
    '- `collections/*/records.sqlite` はオフライン閲覧・クラウド Range 読み取りのため ZIP 内に無圧縮（STORE）で格納されています。',
    ''
  );

  return lines.join('\n');
};
