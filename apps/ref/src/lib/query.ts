import type { kintoneAPI } from '@konomi-app/kintone-utilities';

const IN_OPERATOR_FIELD_TYPES = new Set<string>([
  'CHECK_BOX',
  'RADIO_BUTTON',
  'MULTI_SELECT',
  'DROP_DOWN',
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'STATUS',
  'STATUS_ASSIGNEE',
  'CREATOR',
  'MODIFIER',
]);

const escapeQueryString = (raw: string): string => raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const extractKeyValues = (field: kintoneAPI.Field): string[] => {
  const { value } = field;
  if (value === null || value === undefined) {
    return [];
  }
  if (typeof value === 'string') {
    return value ? [value] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        if (item && typeof item === 'object' && 'code' in item && typeof item.code === 'string') {
          return item.code;
        }
        return '';
      })
      .filter(Boolean);
  }
  if (typeof value === 'object' && 'code' in value && typeof value.code === 'string') {
    return value.code ? [value.code] : [];
  }
  return [];
};

/**
 * キーフィールドの値から参照先アプリを検索する kintone クエリ文字列を構築する。
 * キー値が空の場合は `null` を返す。
 */
export const buildReferenceQuery = (
  referenceKeyField: string,
  currentKeyField: kintoneAPI.Field | undefined,
  referenceKeyFieldType?: string
): string | null => {
  if (!referenceKeyField || !currentKeyField) {
    return null;
  }

  const values = extractKeyValues(currentKeyField);
  if (values.length === 0) {
    return null;
  }

  const operatorFieldType = referenceKeyFieldType ?? currentKeyField.type;
  if (IN_OPERATOR_FIELD_TYPES.has(operatorFieldType)) {
    const quoted = values.map((v) => `"${escapeQueryString(v)}"`).join(', ');
    return `${referenceKeyField} in (${quoted})`;
  }

  return `${referenceKeyField} = "${escapeQueryString(values[0] ?? '')}"`;
};

/**
 * LINK フィールドの値から安全な href を解決する。
 */
export const resolveLinkHref = (rawValue: string): string | null => {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) {
    return null;
  }
  if (trimmed.includes('@')) {
    return `mailto:${trimmed}`;
  }
  return `tel:${trimmed}`;
};
