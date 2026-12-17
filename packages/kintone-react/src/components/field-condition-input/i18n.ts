export {
  type ConditionLanguage as Language,
  type ConditionTranslationKey as TranslationKey,
  createConditionTranslator as useTranslations,
  kintoneConditionUi as ui,
} from '@repo/utils/kintone-condition';

export const defaultLang = 'ja' as const;
