import type { DraftEnvelope } from '@/schema/draft-envelope';

/**
 * メッセージ内の {0}, {1} ... プレースホルダを引数で置換する。
 */
export const formatMessage = (template: string, ...args: Array<string | number>): string =>
  template.replace(/\{(\d+)\}/g, (_, indexStr: string) => {
    const index = Number(indexStr);
    return args[index] !== undefined ? String(args[index]) : `{${indexStr}}`;
  });

/**
 * 保存時刻（エポックミリ秒）を読みやすい日時文字列へ整形する。
 */
export const formatSavedDateTime = (timestamp: number): string => {
  const date = new Date(timestamp);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const sec = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${min}:${sec}`;
};

/**
 * 保存時刻（エポックミリ秒）を時刻のみ（HH:mm:ss）へ整形する。
 */
export const formatSavedTime = (timestamp: number): string => {
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const sec = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${min}:${sec}`;
};

/**
 * レコード作成画面の再利用パラメータから専用スロットキーを生成する。
 */
export const resolveCreateTargetKey = (params: {
  reuse: boolean;
  search: string;
}): { targetKey: string; isReuse: boolean } => {
  if (!params.reuse) {
    return { targetKey: 'new', isReuse: false };
  }
  const searchParams = new URLSearchParams(params.search);
  const sourceRecordId = searchParams.get('record')?.trim();
  if (sourceRecordId && /^\d+$/.test(sourceRecordId)) {
    return { targetKey: `reuse-${sourceRecordId}`, isReuse: true };
  }
  return { targetKey: 'reuse', isReuse: true };
};

/**
 * 下書きエントリから該当レコードの作成／編集画面 URL を組み立てる。
 */
export const buildDraftTargetUrl = (params: {
  draft: Pick<DraftEnvelope, 'appId' | 'guestSpaceId' | 'mode' | 'recordId' | 'targetKey'>;
  isMobile: boolean;
}): string => {
  const { draft, isMobile } = params;
  const appId = encodeURIComponent(draft.appId);
  const spacePrefix = draft.guestSpaceId
    ? `/k/guest/${encodeURIComponent(draft.guestSpaceId)}`
    : '/k';
  const devicePrefix = isMobile ? `${spacePrefix}/m` : spacePrefix;

  if (draft.mode === 'edit' && draft.recordId) {
    const recordId = encodeURIComponent(draft.recordId);
    // モバイル版のレコード画面はレコード ID をクエリパラメータで渡す仕様
    if (isMobile) {
      return `${devicePrefix}/${appId}/show?record=${recordId}#mode=edit`;
    }
    return `${devicePrefix}/${appId}/show#record=${recordId}&mode=edit`;
  }

  if (draft.targetKey.startsWith('reuse-')) {
    const sourceId = draft.targetKey.slice('reuse-'.length);
    if (/^\d+$/.test(sourceId)) {
      return `${devicePrefix}/${appId}/edit?record=${encodeURIComponent(sourceId)}`;
    }
  }

  return `${devicePrefix}/${appId}/edit`;
};
