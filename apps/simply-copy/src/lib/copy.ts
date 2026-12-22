import { getFieldValueAsString, type kintoneAPI } from '@konomi-app/kintone-utilities';
import type { CopyTargetField } from '@/schema/plugin-config';

const TEXT_FIELD_TYPES = new Set<kintoneAPI.Field['type']>([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'RICH_TEXT',
  'LINK',
  'NUMBER',
]);

const cloneValue = <T>(value: T): T => {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // structuredClone 不可な値のみそのまま返す
    }
  }
  return value;
};

/**
 * 指定されたフィールドペアに従って、レコード内の値をコピーする。
 * コピーを実行したフィールド数を返す。
 */
export const copyFieldValues = (
  record: kintoneAPI.RecordData,
  copyTargetFields: readonly CopyTargetField[]
): number => {
  let copiedCount = 0;

  for (const { src, dst } of copyTargetFields) {
    if (!src || !dst) {
      continue;
    }

    const srcField = record[src];
    const dstField = record[dst];
    if (!srcField || !dstField) {
      continue;
    }

    if (TEXT_FIELD_TYPES.has(dstField.type)) {
      dstField.value = getFieldValueAsString(srcField);
    } else {
      dstField.value = cloneValue(srcField.value);
    }
    copiedCount += 1;
  }

  return copiedCount;
};
