/**
 * Chatwork API に関する純粋な処理。
 */

/** Chatwork API のルーム配下の URL。プラグイン用プロキシ設定はこの URL に前方一致で付与される */
export const CHATWORK_ROOMS_API = 'https://api.chatwork.com/v2/rooms/';

/** API トークンを送るヘッダー名 */
export const CHATWORK_TOKEN_HEADER = 'X-ChatWorkToken';

/** Chatwork のメッセージ本文の上限（文字数）。超える分は切り詰める */
export const CHATWORK_MESSAGE_MAX_LENGTH = 65535;

export const isValidRoomId = (roomId: string): boolean => /^\d+$/.test(roomId.trim());

export const buildMessageUrl = (roomId: string): string =>
  `${CHATWORK_ROOMS_API}${roomId.trim()}/messages`;

/**
 * 「123, 456」のような入力からアカウント ID の配列を作る。数字以外は捨てる。
 */
export const parseAccountIds = (input: string): string[] => {
  const ids = input
    .split(/[\s,、，]+/)
    .map((part) => part.trim())
    .filter((part) => /^\d+$/.test(part));
  return [...new Set(ids)];
};

/**
 * 宛先（To / 全員）を先頭に付けた本文を作る。
 */
export const buildChatworkMessage = (params: {
  text: string;
  mentionAccountIds: string[];
  mentionAll: boolean;
}): string => {
  const mentions: string[] = [];
  if (params.mentionAll) {
    mentions.push('[toall]');
  }
  for (const id of params.mentionAccountIds) {
    if (/^\d+$/.test(id)) {
      mentions.push(`[To:${id}]`);
    }
  }
  const head = mentions.length > 0 ? `${mentions.join(' ')}\n` : '';
  return `${head}${params.text}`.slice(0, CHATWORK_MESSAGE_MAX_LENGTH);
};

/**
 * プロキシ経由で送る form 形式の本文。
 */
export const buildFormBody = (message: string): string => `body=${encodeURIComponent(message)}`;
