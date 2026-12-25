import { describe, expect, it } from 'vitest';
import { commonUi, createTranslations } from './i18n';

describe('commonUi', () => {
  it('全言語が日本語(ja)と同一の翻訳キー集合を持つ', () => {
    const baseKeys = Object.keys(commonUi.ja).sort();
    for (const [lang, dict] of Object.entries(commonUi)) {
      expect(Object.keys(dict).sort(), `lang=${lang}`).toEqual(baseKeys);
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${lang}.${key} should not be empty`).toBeGreaterThan(0);
      }
    }
  });
});

describe('createTranslations', () => {
  it('指定言語の翻訳を返し、未定義言語は defaultLang にフォールバックする', () => {
    const ui = {
      en: { greeting: 'Hello, {0}!', onlyDefault: 'Default Only' },
      fr: { greeting: 'Bonjour, {0}!' },
    } as const;

    const tFr = createTranslations({ ui, lang: 'fr', defaultLang: 'en' });
    expect(tFr('greeting', 'Alice')).toBe('Bonjour, Alice!');
    expect(tFr('onlyDefault')).toBe('Default Only');

    // 'ja' が存在しない辞書でも指定した defaultLang ('en') へフォールバックすること
    const tUnknown = createTranslations({ ui, lang: 'de', defaultLang: 'en' });
    expect(tUnknown('greeting', 'Bob')).toBe('Hello, Bob!');
  });

  it('defaultLang 省略時は ja を既定言語として使用する', () => {
    const tJa = createTranslations({ ui: commonUi, lang: 'unknown' });
    expect(tJa('common.config.button.save')).toBe(commonUi.ja['common.config.button.save']);
  });

  it('同一プレースホルダが複数回出現してもすべて置換し、特殊置換記号や連鎖置換を起こさない', () => {
    const ui = {
      ja: { msg: '{0} と {1} の差分（対象: {0}）' },
    } as const;
    const t = createTranslations({ ui, lang: 'ja' });
    expect(t('msg', '顧客アプリ', '案件アプリ')).toBe(
      '顧客アプリ と 案件アプリ の差分（対象: 顧客アプリ）'
    );
    expect(t('msg', '価格 $$100 / {1}', '$&結果')).toBe(
      '価格 $$100 / {1} と $&結果 の差分（対象: 価格 $$100 / {1}）'
    );
  });

  it('Object.prototype 上の言語名やキー名が渡されても安全に処理する', () => {
    const ui = {
      en: { hello: 'Hello' },
    } as const;
    const t = createTranslations({ ui, lang: 'toString', defaultLang: 'en' });
    expect(t('hello')).toBe('Hello');
    expect(t('toString' as keyof (typeof ui)['en'])).toBe('');
  });
});
