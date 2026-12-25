import { commonUi, createTranslations } from '@repo/utils';
import { LANGUAGE } from './global';

export const ui = {
  ja: {
    ...commonUi.ja,
    'common.cancel': 'キャンセル',
    'common.clear': 'クリア',
    'common.get': '取得',
  },
  en: {
    ...commonUi.en,
    'common.cancel': 'Cancel',
    'common.clear': 'Clear',
    'common.get': 'Get',
  },
  es: {
    ...commonUi.es,
    'common.cancel': 'Cancelar',
    'common.clear': 'Limpiar',
    'common.get': 'Obtener',
  },
  zh: {
    ...commonUi.zh,
    'common.cancel': '取消',
    'common.clear': '清除',
    'common.get': '获取',
  },
  'zh-TW': {
    ...commonUi['zh-TW'],
    'common.cancel': '取消',
    'common.clear': '清除',
    'common.get': '取得',
  },
} as const;

export type Language = keyof typeof ui;

export const defaultLang = 'ja' satisfies Language;

const isSupportedLang = (lang: string): lang is Language => lang in ui;

/**
 * 指定された言語に対応する翻訳関数を返します。
 * @param lang - 言語のキー
 * @returns 指定された言語に対応する翻訳関数
 */
export function createTranslator(lang: string) {
  const validLang = isSupportedLang(lang) ? lang : defaultLang;
  return createTranslations({ ui, lang: validLang, defaultLang });
}

export const t = createTranslator(LANGUAGE);
