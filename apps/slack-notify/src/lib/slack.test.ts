import { describe, expect, it } from 'vitest';
import {
  buildPostBody,
  buildSlackMessage,
  escapeSlackText,
  isBotToken,
  isValidChannelId,
  parseUserIds,
  readSlackError,
} from './slack';

describe('slack', () => {
  it('チャンネル ID の形を確かめる', () => {
    expect(isValidChannelId('C0123ABCD')).toBe(true);
    expect(isValidChannelId(' G0123ABCD ')).toBe(true);
    expect(isValidChannelId('#general')).toBe(false);
    expect(isValidChannelId('')).toBe(false);
  });

  it('Bot トークンの形を確かめる', () => {
    // 判定は接頭辞だけを見る。秘密情報の検出や OSS 同期に引っかからないよう、トークンらしい値は書かない。
    expect(isBotToken('xoxb-dummy')).toBe(true);
    expect(isBotToken('xoxp-dummy')).toBe(false);
  });

  it('ユーザー ID の入力を整える', () => {
    expect(parseUserIds('U0123ABC, <@U0456DEF>、bad U0123ABC')).toEqual(['U0123ABC', 'U0456DEF']);
  });

  it('本文の & < > をエスケープし、宛先を先頭に付ける', () => {
    expect(escapeSlackText('<!channel> a&b')).toBe('&lt;!channel&gt; a&amp;b');
    expect(
      buildSlackMessage({
        text: '見積 <至急>',
        mentionUserIds: ['U0123ABC', 'x'],
        mentionChannel: true,
      })
    ).toBe('<!channel> <@U0123ABC>\n見積 &lt;至急&gt;');
  });

  it('JSON 本文', () => {
    expect(JSON.parse(buildPostBody(' C0123ABCD ', 'hi'))).toEqual({
      channel: 'C0123ABCD',
      text: 'hi',
      unfurl_links: false,
    });
  });

  it('応答の失敗理由を読む', () => {
    expect(readSlackError(200, '{"ok":true}')).toBeNull();
    expect(readSlackError(200, '{"ok":false,"error":"not_in_channel"}')).toBe('not_in_channel');
    expect(readSlackError(500, '')).toBe('HTTP 500');
    expect(readSlackError(200, 'x')).toBe('invalid_response');
  });
});
