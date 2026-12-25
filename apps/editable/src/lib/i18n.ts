import { commonUi, createTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'test.sample': 'サンプル',
  },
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
