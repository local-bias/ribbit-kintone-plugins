import { fieldValueToText, type NotifyRecordLike } from './value';

export type NotifyTemplateContext = {
  record: NotifyRecordLike;
  /** `{{$...}}` で差し込む値（例: recordUrl, recordId, appName, user, nextStatus, action, triggerLabel） */
  variables: Record<string, string | number | null | undefined>;
};

const PLACEHOLDER = /\{\{\s*(\$?[^{}\s]+)\s*\}\}/g;

/**
 * 本文のひな形に値を差し込む。
 * - `{{フィールドコード}}`: そのフィールドの値
 * - `{{$名前}}`: variables の値
 * 見つからないものは空文字にする。
 */
export const renderTemplate = (template: string, context: NotifyTemplateContext): string =>
  template.replace(PLACEHOLDER, (_match, key: string) => {
    if (key.startsWith('$')) {
      const value = context.variables[key.slice(1)];
      return value === null || value === undefined ? '' : String(value);
    }
    return fieldValueToText(context.record[key]);
  });

/**
 * ひな形が参照しているフィールドコードの一覧（設定画面での確認用）。
 */
export const listTemplateFieldCodes = (template: string): string[] => {
  const codes = new Set<string>();
  for (const match of template.matchAll(PLACEHOLDER)) {
    const key = match[1];
    if (key && !key.startsWith('$')) {
      codes.add(key);
    }
  }
  return [...codes];
};
