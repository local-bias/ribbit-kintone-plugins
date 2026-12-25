import { commonUi, createTranslations } from '@repo/utils';
import { LANGUAGE } from './global';

export const t = createTranslations({
  ui: commonUi,
  lang: LANGUAGE,
  defaultLang: 'ja',
});
