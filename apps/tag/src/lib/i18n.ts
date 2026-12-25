import { commonUi, createTranslations } from '@repo/utils';
import { LANGUAGE } from './global';

export type Language = keyof typeof commonUi;

export const defaultLang = 'ja' satisfies Language;

export const t = createTranslations({
  ui: commonUi,
  lang: LANGUAGE as Language,
  defaultLang,
});
