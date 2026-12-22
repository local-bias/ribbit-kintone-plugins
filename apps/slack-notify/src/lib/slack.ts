/**
 * Slack Web API に関する純粋な処理。
 */

/** メッセージ投稿の API。プラグイン用プロキシ設定もこの URL に登録する */
export const SLACK_POST_MESSAGE_API = 'https://slack.com/api/chat.postMessage';

/** Slack のメッセージ本文の上限（文字数）。超える分は切り詰める */
export const SLACK_MESSAGE_MAX_LENGTH = 40000;

/** チャンネル ID（C… / G…）か DM の ID（D…）。英大文字と数字 */
export const isValidChannelId = (channelId: string): boolean =>
  /^[CGD][A-Z0-9]{6,}$/.test(channelId.trim());

/** Bot トークン（xoxb-…）の形かどうか */
export const isBotToken = (token: string): boolean => /^xoxb-[A-Za-z0-9-]+$/.test(token.trim());

/**
 * 「U0123ABC, U0456DEF」のような入力からユーザー ID の配列を作る。形の合わないものは捨てる。
 */
export const parseUserIds = (input: string): string[] => {
  const ids = input
    .split(/[\s,、，]+/)
    .map((part) => part.trim().replace(/^<@|>$/g, ''))
    .filter((part) => /^[UW][A-Z0-9]{6,}$/.test(part));
  return [...new Set(ids)];
};

/**
 * Slack の制御文字（& < >）をエスケープする。メンションの記法を本文から作られないようにする。
 */
export const escapeSlackText = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * 宛先（ユーザー / チャンネル全員）を先頭に付けた本文を作る。
 */
export const buildSlackMessage = (params: {
  text: string;
  mentionUserIds: string[];
  mentionChannel: boolean;
}): string => {
  const mentions: string[] = [];
  if (params.mentionChannel) {
    mentions.push('<!channel>');
  }
  for (const id of params.mentionUserIds) {
    if (/^[UW][A-Z0-9]{6,}$/.test(id)) {
      mentions.push(`<@${id}>`);
    }
  }
  const head = mentions.length > 0 ? `${mentions.join(' ')}\n` : '';
  return `${head}${escapeSlackText(params.text)}`.slice(0, SLACK_MESSAGE_MAX_LENGTH);
};

/**
 * プロキシ経由で送る JSON の本文。
 */
export const buildPostBody = (channelId: string, message: string): string =>
  JSON.stringify({ channel: channelId.trim(), text: message, unfurl_links: false });

/**
 * chat.postMessage の応答から失敗理由を取り出す。成功なら null。
 */
export const readSlackError = (status: number, body: string): string | null => {
  if (status < 200 || status >= 300) {
    return `HTTP ${status}`;
  }
  try {
    const parsed = JSON.parse(body) as { ok?: boolean; error?: string };
    return parsed.ok ? null : (parsed.error ?? 'unknown_error');
  } catch {
    return 'invalid_response';
  }
};
