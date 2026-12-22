import { describe, expect, it } from 'vitest';
import {
  buildChatworkMessage,
  buildFormBody,
  buildMessageUrl,
  isValidRoomId,
  parseAccountIds,
} from './chatwork';

describe('chatwork', () => {
  it('ルーム ID は数字のみ', () => {
    expect(isValidRoomId('123456')).toBe(true);
    expect(isValidRoomId(' 123 ')).toBe(true);
    expect(isValidRoomId('rid123')).toBe(false);
    expect(isValidRoomId('')).toBe(false);
  });

  it('メッセージ送信 URL', () => {
    expect(buildMessageUrl('42')).toBe('https://api.chatwork.com/v2/rooms/42/messages');
  });

  it('アカウント ID の入力を数字だけの重複なし配列にする', () => {
    expect(parseAccountIds('123, 456、abc 123\n789')).toEqual(['123', '456', '789']);
  });

  it('宛先を先頭に付ける', () => {
    expect(
      buildChatworkMessage({ text: '本文', mentionAccountIds: ['1', 'x', '2'], mentionAll: true })
    ).toBe('[toall] [To:1] [To:2]\n本文');
    expect(buildChatworkMessage({ text: '本文', mentionAccountIds: [], mentionAll: false })).toBe(
      '本文'
    );
  });

  it('form 形式にエンコードする', () => {
    expect(buildFormBody('a&b=c 日本')).toBe(`body=${encodeURIComponent('a&b=c 日本')}`);
  });
});
