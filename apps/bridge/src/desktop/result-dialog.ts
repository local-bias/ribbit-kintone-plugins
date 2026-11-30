import { dialog } from '@repo/ui/web-components';
import { t } from '@/lib/i18n';

export type ResultLogStatus = 'success' | 'skip' | 'error';

export interface ResultLog {
  message: string;
  status: ResultLogStatus;
}

/**
 * ダイアログのHTMLに文字列を埋め込む際のエスケープを行います
 *
 * アプリ名やフィールドコードなど、ユーザーが入力した値を含むためエスケープが必要です。
 */
export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/**
 * 項目を箇条書きのHTMLにします
 *
 * 項目にはアプリ名やサーバーが返したエラーメッセージなど、ユーザーが入力した値を含みうるため、
 * エスケープして埋め込みます。複数行の項目は改行を保って表示します。
 */
export const toListHtml = (items: string[]): string => {
  const rows = items
    .map(
      (item) =>
        `<li style="margin:4px 0;white-space:pre-wrap;word-break:break-word;">${escapeHtml(item)}</li>`
    )
    .join('');
  return `<ul style="padding-left:1.2em;list-style:disc;">${rows}</ul>`;
};

const STATUS_STYLE: Record<ResultLogStatus, { border: string; icon: string }> = {
  success: { border: '#2e7d32', icon: '✓' },
  skip: { border: '#ed6c02', icon: '–' },
  error: { border: '#c62828', icon: '✗' },
};

/**
 * 実行ログを一覧表示するダイアログを表示します
 */
export const showResultDialog = async (logs: ResultLog[]): Promise<void> => {
  const logHtml = logs
    .map(({ message, status }) => {
      const { border, icon } = STATUS_STYLE[status];
      return [
        `<div style="display:flex;align-items:flex-start;padding:8px 12px;margin:4px 0;`,
        `border-left:4px solid ${border};border-radius:0 4px 4px 0;">`,
        `<span style="font-weight:bold;color:${border};margin-right:8px;flex-shrink:0;">${icon}</span>`,
        `<span style="word-break:break-word;white-space:pre-wrap;">${escapeHtml(message)}</span>`,
        `</div>`,
      ].join('');
    })
    .join('');

  await dialog.alert({
    title: t('desktop.resultDialog.title'),
    html: `<div style="font-size:14px;text-align:left;min-width:400px;">${logHtml}</div>`,
    type: 'info',
  });
};
