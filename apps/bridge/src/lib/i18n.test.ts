import { describe, expect, test } from 'vitest';
import { createTranslator, format, ui } from './i18n';

describe('format', () => {
  test('プレースホルダーを引数で置換する', () => {
    expect(format('{0}: 対象{1}件', '顧客マスタ', 12)).toBe('顧客マスタ: 対象12件');
  });

  test('同じプレースホルダーを複数回置換する', () => {
    expect(format('{0} と {0}', 'A')).toBe('A と A');
  });

  test('引数が不足している場合はプレースホルダーを残す', () => {
    expect(format('{0} / {1}', 'A')).toBe('A / {1}');
  });

  test('プレースホルダーが無い場合はそのまま返す', () => {
    expect(format('固定のメッセージ')).toBe('固定のメッセージ');
  });

  test('数値の0を空文字に落とさない', () => {
    expect(format('{0}件', 0)).toBe('0件');
  });
});

describe('createTranslator', () => {
  test('指定した言語の翻訳を返す', () => {
    expect(createTranslator('en')('desktop.bulkBridge.button')).toBe('Bulk bridge');
    expect(createTranslator('ja')('desktop.bulkBridge.button')).toBe('一括連携');
  });

  test('サポートしていない言語は日本語にフォールバックする', () => {
    expect(createTranslator('fr')('desktop.bulkBridge.button')).toBe('一括連携');
  });
});

describe('翻訳の網羅性', () => {
  const languages = Object.keys(ui) as (keyof typeof ui)[];
  const japaneseKeys = Object.keys(ui.ja);

  test.each(languages)('%s に日本語と同じキーが揃っている', (language) => {
    const missingKeys = japaneseKeys.filter((key) => !(key in ui[language]));
    expect(missingKeys).toEqual([]);
  });

  test.each(languages)('%s に日本語へ存在しない余分なキーが無い', (language) => {
    const extraKeys = Object.keys(ui[language]).filter((key) => !japaneseKeys.includes(key));
    expect(extraKeys).toEqual([]);
  });

  test.each(languages)('%s の翻訳が空文字になっていない', (language) => {
    const emptyKeys = Object.entries(ui[language])
      .filter(([, value]) => typeof value === 'string' && value.trim() === '')
      .map(([key]) => key);
    expect(emptyKeys).toEqual([]);
  });
});
