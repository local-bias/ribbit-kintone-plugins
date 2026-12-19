import { describe, expect, it } from 'vitest';
import {
  doUrlPrefixesOverlap,
  getCanonicalUrlPrefixKey,
  isUrlAllowedByPrefix,
  isValidHttpHeaderName,
  isValidProfileKey,
  normalizeRequestUrl,
  normalizeUrlPrefix,
  resolveProfileUrl,
  UrlValidationError,
} from './url-matcher';

describe('normalizeUrlPrefix', () => {
  it('ルート URL を末尾スラッシュ付きに正規化する', () => {
    expect(normalizeUrlPrefix('https://API.Example.com')).toBe('https://api.example.com/');
    expect(normalizeUrlPrefix('https://api.example.com/')).toBe('https://api.example.com/');
  });

  it('パス付き URL をそのまま正規化する', () => {
    expect(normalizeUrlPrefix('https://api.example.com/v1')).toBe('https://api.example.com/v1');
    expect(normalizeUrlPrefix('https://api.example.com/v1/')).toBe('https://api.example.com/v1/');
  });

  it('http://・認証情報・クエリ・フラグメント・エンコード済みトラバーサルを拒否する', () => {
    expect(() => normalizeUrlPrefix('http://api.example.com/v1')).toThrow(UrlValidationError);
    expect(() => normalizeUrlPrefix('https://user:pass@api.example.com/v1')).toThrow(
      UrlValidationError
    );
    expect(() => normalizeUrlPrefix('https://api.example.com/v1?key=1')).toThrow(
      UrlValidationError
    );
    expect(() => normalizeUrlPrefix('https://api.example.com/v1#section')).toThrow(
      UrlValidationError
    );
    expect(() => normalizeUrlPrefix('https://api.example.com/v1/%2e%2e')).toThrow(
      UrlValidationError
    );
    expect(() => normalizeUrlPrefix('https://api.example.com/v1%2fadmin')).toThrow(
      UrlValidationError
    );
    expect(() => normalizeUrlPrefix('   ')).toThrow(UrlValidationError);
  });

  it('getCanonicalUrlPrefixKey は末尾スラッシュの有無を吸収する', () => {
    expect(getCanonicalUrlPrefixKey('https://api.example.com/v1')).toBe(
      getCanonicalUrlPrefixKey('https://api.example.com/v1/')
    );
    expect(getCanonicalUrlPrefixKey('https://api.example.com/')).toBe('https://api.example.com/');
  });

  it('既知の秘密 URL（Incoming Webhook・Telegram Bot API 等）の登録を拒否し通常 API は許可する', () => {
    const secretUrls = [
      // 判定にはホスト名やパスの接頭辞だけで十分。Push Protection 誤検知を避けるためトークン形式の値は含めない。
      'https://hooks.slack.com/services/',
      'https://hooks.slack.com./services/',
      'https://hooks.slack-gov.com/services/',
      'https://discord.com/api/webhooks/123456789/secret-token',
      'https://discord.com./api/webhooks/123456789/secret-token',
      'https://discordapp.com/api/v10/webhooks/123456789/secret-token',
      'https://contoso.webhook.office.com/webhookb2/xxx/IncomingWebhook/yyy/zzz',
      'https://contoso.webhook.office365.com/webhookb2/xxx/IncomingWebhook/yyy/zzz',
      'https://api.telegram.org/bot123456:ABC-DEF/sendMessage',
      'https://hooks.zapier.com/hooks/catch/',
      'https://maker.ifttt.com/trigger/my_event/with/key/my-secret-key',
    ];
    for (const url of secretUrls) {
      expect(() => normalizeUrlPrefix(url)).toThrowError(UrlValidationError);
      try {
        normalizeUrlPrefix(url);
      } catch (error) {
        expect(error).toBeInstanceOf(UrlValidationError);
        expect((error as UrlValidationError).code).toBe('SECRET_URL_NOT_ALLOWED');
      }
    }

    // ヘッダー認証等を使う通常の API は許可される
    expect(normalizeUrlPrefix('https://slack.com/api')).toBe('https://slack.com/api');
    expect(normalizeUrlPrefix('https://discord.com/api/v10/channels')).toBe(
      'https://discord.com/api/v10/channels'
    );
    expect(normalizeUrlPrefix('https://api.openai.com/v1')).toBe('https://api.openai.com/v1');
  });

  it('doUrlPrefixesOverlap は kintone の文字列前方一致で競合する URL ペアを検知する', () => {
    expect(doUrlPrefixesOverlap('https://api.example.com/v1', 'https://api.example.com/v1/')).toBe(
      true
    );
    expect(
      doUrlPrefixesOverlap('https://api.example.com/v1', 'https://api.example.com/v1/reports')
    ).toBe(true);
    expect(doUrlPrefixesOverlap('https://api.example.com/v1', 'https://api.example.com/v10')).toBe(
      true
    );
    expect(doUrlPrefixesOverlap('https://api.example.com/', 'https://api.example.com/v1')).toBe(
      true
    );
    expect(doUrlPrefixesOverlap('https://api.example.com/v1', 'https://api.example.com/v2')).toBe(
      false
    );
    expect(
      doUrlPrefixesOverlap('https://api.example.com/', 'https://api.example.com.evil.com/')
    ).toBe(false);
  });
});

describe('isUrlAllowedByPrefix', () => {
  it('オリジン一致＋パスセグメント境界で前方一致を判定する', () => {
    expect(isUrlAllowedByPrefix('https://api.example.com/v1', 'https://api.example.com/v1')).toBe(
      true
    );
    expect(
      isUrlAllowedByPrefix(
        'https://api.example.com/v1/chat/completions?foo=bar',
        'https://api.example.com/v1'
      )
    ).toBe(true);

    // 部分文字列バイパス（/v1 vs /v10）を拒否
    expect(
      isUrlAllowedByPrefix('https://api.example.com/v10/chat', 'https://api.example.com/v1')
    ).toBe(false);

    // サブドメイン / 類似ホスト偽装を拒否
    expect(
      isUrlAllowedByPrefix('https://api.example.com.evil.com/v1', 'https://api.example.com/v1')
    ).toBe(false);
    expect(
      isUrlAllowedByPrefix('https://api.example.com:8443/v1', 'https://api.example.com/v1')
    ).toBe(false);

    // パストラバーサルおよびパーセントエンコード済みトラバーサルを拒否
    expect(
      isUrlAllowedByPrefix(
        'https://api.example.com/v1/../admin/secret',
        'https://api.example.com/v1'
      )
    ).toBe(false);
    expect(
      isUrlAllowedByPrefix('https://api.example.com/v1/%2e%2e/admin', 'https://api.example.com/v1')
    ).toBe(false);
    expect(
      isUrlAllowedByPrefix('https://api.example.com/v1/..%2fadmin', 'https://api.example.com/v1')
    ).toBe(false);
    expect(
      isUrlAllowedByPrefix('https://api.example.com/v1/%5cadmin', 'https://api.example.com/v1')
    ).toBe(false);
  });

  it('末尾スラッシュ付きプレフィックスは配下パスのみ許可する', () => {
    expect(
      isUrlAllowedByPrefix('https://api.example.com/v1/items', 'https://api.example.com/v1/')
    ).toBe(true);
    expect(isUrlAllowedByPrefix('https://api.example.com/v1', 'https://api.example.com/v1/')).toBe(
      false
    );
  });

  it('ルートプレフィックスは同一オリジンの全パスを許可する', () => {
    expect(
      isUrlAllowedByPrefix('https://api.example.com/any/path?a=1', 'https://api.example.com')
    ).toBe(true);
    expect(isUrlAllowedByPrefix('https://other.example.com/any', 'https://api.example.com')).toBe(
      false
    );
  });
});

describe('resolveProfileUrl', () => {
  it('相対パスとクエリを安全に結合する', () => {
    expect(
      resolveProfileUrl('https://api.openai.com/v1', '/chat/completions', {
        stream: false,
        empty: undefined,
      })
    ).toBe('https://api.openai.com/v1/chat/completions?stream=false');

    expect(resolveProfileUrl('https://api.openai.com/v1', 'models')).toBe(
      'https://api.openai.com/v1/models'
    );

    expect(resolveProfileUrl('https://api.example.com/v1/search', '?q=test')).toBe(
      'https://api.example.com/v1/search?q=test'
    );
  });

  it('許可範囲外の絶対 URL・プロトコル相対 URL・パストラバーサルを拒否する', () => {
    expect(() => resolveProfileUrl('https://api.example.com/v1', '../v2/secret')).toThrow(
      UrlValidationError
    );
    expect(() => resolveProfileUrl('https://api.example.com/v1', '%2e%2e/v2/secret')).toThrow(
      UrlValidationError
    );
    expect(() => resolveProfileUrl('https://api.example.com/v1', '//evil.com/steal')).toThrow(
      UrlValidationError
    );
    expect(() => resolveProfileUrl('https://api.example.com/v1', 'https://evil.com/v1')).toThrow(
      UrlValidationError
    );
  });
});

describe('normalizeRequestUrl & validators', () => {
  it('リクエスト URL はクエリ付き https のみ許可する（クエリ内の %2f 等は許可）', () => {
    expect(normalizeRequestUrl('https://api.example.com/items?page=2&next=%2fhome')).toBe(
      'https://api.example.com/items?page=2&next=%2fhome'
    );
    expect(() => normalizeRequestUrl('http://api.example.com/items')).toThrow(UrlValidationError);
  });

  it('プロファイルキーとヘッダー名を検証する', () => {
    expect(isValidProfileKey('openai-prod_1.0')).toBe(true);
    expect(isValidProfileKey('has space')).toBe(false);
    expect(isValidProfileKey('')).toBe(false);

    expect(isValidHttpHeaderName('Authorization')).toBe(true);
    expect(isValidHttpHeaderName('X-Api-Key')).toBe(true);
    expect(isValidHttpHeaderName('Bad Header')).toBe(false);
    expect(isValidHttpHeaderName('X-Test\r\nInjected: 1')).toBe(false);
  });
});
