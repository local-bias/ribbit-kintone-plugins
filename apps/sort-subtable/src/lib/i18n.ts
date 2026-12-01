import { commonUi, useTranslations } from '@repo/utils';
import { LANGUAGE } from './global';

// biome-ignore lint/correctness/useHookAtTopLevel: @repo/utilsのuseTranslationsはReact Hookではなく純粋な翻訳関数ファクトリ
export const t = useTranslations({
  ui: commonUi,
  lang: LANGUAGE,
  defaultLang: 'ja',
});
