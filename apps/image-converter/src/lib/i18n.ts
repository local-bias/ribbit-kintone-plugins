import { commonUi, createTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

export const ui = mergeDeep(commonUi, {
  ja: {},
  en: {},
  es: {},
  zh: {},
  'zh-TW': {},
} as const);

export const t = createTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
