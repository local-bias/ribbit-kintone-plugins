import { describe, expect, it } from 'vitest';
import { fuzzyMatch } from './fuzzy-search';

describe('fuzzyMatch', () => {
  it('空クエリは常に true を返す', () => {
    expect(fuzzyMatch('タナカ株式会社', '')).toBe(true);
    expect(fuzzyMatch('', '')).toBe(true);
  });

  it('大文字小文字を区別しない通常の部分一致を判定する', () => {
    expect(fuzzyMatch('Kintone Plugin', 'plugin')).toBe(true);
    expect(fuzzyMatch('Kintone Plugin', 'KINTONE')).toBe(true);
    expect(fuzzyMatch('Kintone Plugin', 'excel')).toBe(false);
  });

  it('ひらがな・カタカナ・全角英数字を正規化して一致させる', () => {
    expect(fuzzyMatch('タナカ株式会社', 'たなか')).toBe(true);
    expect(fuzzyMatch('たなか株式会社', 'タナカ')).toBe(true);
    expect(fuzzyMatch('ＡＢＣ１２３テスト', 'abc123')).toBe(true);
    expect(fuzzyMatch('abc123', 'ＡＢＣ')).toBe(true);
  });

  it('ローマ字入力でひらがな・カタカナ（単音・拗音・長音・濁音）を検索できる', () => {
    expect(fuzzyMatch('タナカ株式会社', 'tana')).toBe(true);
    expect(fuzzyMatch('きょうと', 'kyouto')).toBe(true);
    expect(fuzzyMatch('しゃしん', 'shashin')).toBe(true);
    expect(fuzzyMatch('パーティー', 'pa-ti')).toBe(true);
    expect(fuzzyMatch('ファイル', 'fairu')).toBe(true);
    expect(fuzzyMatch('じょうほう', 'jouhou')).toBe(true);
  });

  it('促音（っ）を次の子音重複へ変換し、末尾単独の促音は tt へフォールバックする', () => {
    expect(fuzzyMatch('がっこう', 'gakkou')).toBe(true);
    expect(fuzzyMatch('チャット', 'chatto')).toBe(true);
    expect(fuzzyMatch('あっ', 'att')).toBe(true);
  });

  it('一致しないクエリには false を返す', () => {
    expect(fuzzyMatch('タナカ株式会社', 'sato')).toBe(false);
    expect(fuzzyMatch('東京', 'tokyo')).toBe(false);
  });
});
