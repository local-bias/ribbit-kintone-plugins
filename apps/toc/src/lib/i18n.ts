import { commonUi, useTranslations } from '@repo/utils';
import { LANGUAGE } from './global';

export type Language = keyof typeof commonUi;

export const defaultLang = 'ja' satisfies Language;

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui: commonUi,
  lang: LANGUAGE as Language,
  defaultLang,
});
