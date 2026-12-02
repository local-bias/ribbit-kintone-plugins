import { nanoid } from 'nanoid';

export type OperatorType =
  | '='
  | '!='
  | '>'
  | '<'
  | '>='
  | '<='
  | 'in'
  | 'not in'
  | 'like'
  | 'not like'
  | 'is'
  | 'is not';

export type ValueInputType = 'text' | 'multiText' | 'empty' | 'function';

export interface QueryCondition {
  id: string;
  fieldCode: string;
  operator: OperatorType;
  value: string;
}

export type LogicalJoin = 'and' | 'or';

export interface QueryGroup {
  id: string;
  conditions: QueryCondition[];
  innerJoin: LogicalJoin;
  joinWithPrevious?: LogicalJoin;
}

export interface BuilderState {
  groups: QueryGroup[];
}

export interface KintoneFunction {
  value: string;
  label: string;
}

export interface QuerySegment {
  expression: string;
  joinWithPrevious?: LogicalJoin;
}

const OPERATORS_BY_FIELD_TYPE: Record<string, OperatorType[]> = {
  RECORD_NUMBER: ['=', '!=', '>', '<', '>=', '<=', 'in', 'not in'],
  __ID__: ['=', '!=', '>', '<', '>=', '<=', 'in', 'not in'],
  CREATOR: ['in', 'not in'],
  MODIFIER: ['in', 'not in'],
  CREATED_TIME: ['=', '!=', '>', '<', '>=', '<='],
  UPDATED_TIME: ['=', '!=', '>', '<', '>=', '<='],
  SINGLE_LINE_TEXT: ['=', '!=', 'in', 'not in', 'like', 'not like'],
  LINK: ['=', '!=', 'in', 'not in', 'like', 'not like'],
  NUMBER: ['=', '!=', '>', '<', '>=', '<=', 'in', 'not in'],
  CALC: ['=', '!=', '>', '<', '>=', '<=', 'in', 'not in'],
  MULTI_LINE_TEXT: ['like', 'not like', 'is', 'is not'],
  RICH_TEXT: ['like', 'not like'],
  CHECK_BOX: ['in', 'not in'],
  RADIO_BUTTON: ['in', 'not in'],
  DROP_DOWN: ['in', 'not in'],
  MULTI_SELECT: ['in', 'not in'],
  FILE: ['like', 'not like', 'is', 'is not'],
  DATE: ['=', '!=', '>', '<', '>=', '<='],
  TIME: ['=', '!=', '>', '<', '>=', '<='],
  DATETIME: ['=', '!=', '>', '<', '>=', '<='],
  USER_SELECT: ['in', 'not in'],
  ORGANIZATION_SELECT: ['in', 'not in'],
  GROUP_SELECT: ['in', 'not in'],
  STATUS: ['=', '!=', 'in', 'not in'],
};

const ALL_OPERATORS: OperatorType[] = [
  '=',
  '!=',
  '>',
  '<',
  '>=',
  '<=',
  'in',
  'not in',
  'like',
  'not like',
  'is',
  'is not',
];

const DATE_FUNCTIONS: KintoneFunction[] = [
  { value: 'TODAY()', label: 'TODAY()' },
  { value: 'YESTERDAY()', label: 'YESTERDAY()' },
  { value: 'TOMORROW()', label: 'TOMORROW()' },
  { value: 'THIS_WEEK()', label: 'THIS_WEEK()' },
  { value: 'LAST_WEEK()', label: 'LAST_WEEK()' },
  { value: 'NEXT_WEEK()', label: 'NEXT_WEEK()' },
  { value: 'THIS_MONTH()', label: 'THIS_MONTH()' },
  { value: 'LAST_MONTH()', label: 'LAST_MONTH()' },
  { value: 'NEXT_MONTH()', label: 'NEXT_MONTH()' },
  { value: 'THIS_YEAR()', label: 'THIS_YEAR()' },
  { value: 'LAST_YEAR()', label: 'LAST_YEAR()' },
  { value: 'NEXT_YEAR()', label: 'NEXT_YEAR()' },
];

const DATETIME_FUNCTIONS: KintoneFunction[] = [
  { value: 'NOW()', label: 'NOW()' },
  ...DATE_FUNCTIONS,
];

const USER_FUNCTIONS: KintoneFunction[] = [{ value: 'LOGINUSER()', label: 'LOGINUSER()' }];

const ORG_FUNCTIONS: KintoneFunction[] = [
  { value: 'PRIMARY_ORGANIZATION()', label: 'PRIMARY_ORGANIZATION()' },
];

const FUNCTIONS_BY_FIELD_TYPE: Record<string, KintoneFunction[]> = {
  CREATED_TIME: DATETIME_FUNCTIONS,
  UPDATED_TIME: DATETIME_FUNCTIONS,
  DATE: DATE_FUNCTIONS,
  DATETIME: DATETIME_FUNCTIONS,
  CREATOR: USER_FUNCTIONS,
  MODIFIER: USER_FUNCTIONS,
  USER_SELECT: USER_FUNCTIONS,
  ORGANIZATION_SELECT: ORG_FUNCTIONS,
};

export const getOperatorsForFieldType = (fieldType: string | undefined): OperatorType[] => {
  if (!fieldType) return ALL_OPERATORS;
  return OPERATORS_BY_FIELD_TYPE[fieldType] ?? ALL_OPERATORS;
};

export const getFunctionsForFieldType = (fieldType: string | undefined): KintoneFunction[] => {
  if (!fieldType) return [];
  return FUNCTIONS_BY_FIELD_TYPE[fieldType] ?? [];
};

export const getValueInputType = (operator: OperatorType): ValueInputType => {
  if (operator === 'is' || operator === 'is not') return 'empty';
  if (operator === 'in' || operator === 'not in') return 'multiText';
  return 'text';
};

export const isFunctionValue = (value: string): boolean => /^[A-Z_]+\([^()]*\)$/.test(value.trim());

export const escapeQueryString = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

export const unescapeQueryString = (value: string): string => value.replace(/\\(["\\])/g, '$1');

export const getNewQueryCondition = (): QueryCondition => ({
  id: nanoid(),
  fieldCode: '',
  operator: '=',
  value: '',
});

export const getNewGroup = (joinWithPrevious?: LogicalJoin): QueryGroup => ({
  id: nanoid(),
  conditions: [getNewQueryCondition()],
  innerJoin: 'and',
  joinWithPrevious,
});

export const getNewBuilderState = (): BuilderState => ({
  groups: [],
});

export const normalizeBuilderState = (state: BuilderState): BuilderState => ({
  groups: state.groups.map((group, index) => ({
    ...group,
    joinWithPrevious: index === 0 ? undefined : (group.joinWithPrevious ?? 'or'),
  })),
});

export const isEscaped = (value: string, index: number): boolean => {
  let backslashCount = 0;
  for (let cursor = index - 1; cursor >= 0 && value[cursor] === '\\'; cursor--) {
    backslashCount++;
  }
  return backslashCount % 2 === 1;
};

/**
 * 文字列リテラル（`"..."`）の中身を空文字列へ置換し、クォート外の構文判定に使える文字列を返す。
 * 未閉のクォートがある場合は `null` を返す。
 */
const stripQuotedStrings = (value: string): string | null => {
  let result = '';
  let inQuote = false;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === '"' && !isEscaped(value, i)) {
      inQuote = !inQuote;
      result += '"';
      continue;
    }
    if (!inQuote) {
      result += char;
    }
  }
  return inQuote ? null : result;
};

/**
 * ビルダーモード非対応の句（`order by` / `limit N` / `offset N`）が文字列リテラル外に存在するかを判定する。
 * 未閉のクォートがある場合は `false` を返す（後続の構文解析で `null` として拒否される前提）。
 */
export const hasUnsupportedClause = (query: string): boolean => {
  const stripped = stripQuotedStrings(query);
  if (stripped === null) {
    return false;
  }
  return /\b(?:order\s+by|(?:limit|offset)\s+\d+)\b/i.test(stripped);
};

/**
 * `in (...)` / `not in (...)` の括弧内を厳密にパースし、改行区切りの値文字列を返す。
 * 空リスト・非対応トークン（数値リテラルや不正構文など）が 1 件でも含まれる場合は `null` を返す。
 */
export const parseInValues = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const parts: string[] = [];
  let cursor = 0;

  while (cursor < trimmed.length) {
    while (cursor < trimmed.length && /\s/.test(trimmed[cursor] ?? '')) {
      cursor++;
    }
    if (cursor >= trimmed.length) {
      return null;
    }

    const rest = trimmed.slice(cursor);
    const stringMatch = rest.match(/^"((?:[^"\\]|\\.)*)"/);
    if (stringMatch && stringMatch[1] !== undefined) {
      parts.push(unescapeQueryString(stringMatch[1]));
      cursor += stringMatch[0].length;
    } else {
      const funcMatch = rest.match(/^([A-Z_]+\([^()]*\))/);
      if (funcMatch?.[1]) {
        parts.push(funcMatch[1]);
        cursor += funcMatch[0].length;
      } else {
        return null;
      }
    }

    while (cursor < trimmed.length && /\s/.test(trimmed[cursor] ?? '')) {
      cursor++;
    }
    if (cursor === trimmed.length) {
      break;
    }
    if (trimmed[cursor] !== ',') {
      return null;
    }
    cursor++;
    // 末尾カンマは構文不正として拒否
    if (!trimmed.slice(cursor).trim()) {
      return null;
    }
  }

  return parts.length > 0 ? parts.join('\n') : null;
};

export const parseSingleCondition = (expr: string): QueryCondition | null => {
  const trimmed = expr.trim();

  const isNotMatch = trimmed.match(/^(\S+)\s+is\s+not\s+empty\s*$/i);
  if (isNotMatch?.[1]) {
    return { id: nanoid(), fieldCode: isNotMatch[1], operator: 'is not', value: 'empty' };
  }

  const isMatch = trimmed.match(/^(\S+)\s+is\s+empty\s*$/i);
  if (isMatch?.[1]) {
    return { id: nanoid(), fieldCode: isMatch[1], operator: 'is', value: 'empty' };
  }

  const notInMatch = trimmed.match(/^(\S+)\s+not\s+in\s+\((.+)\)\s*$/i);
  if (notInMatch?.[1] && notInMatch[2] !== undefined) {
    const values = parseInValues(notInMatch[2]);
    if (values === null) {
      return null;
    }
    return { id: nanoid(), fieldCode: notInMatch[1], operator: 'not in', value: values };
  }

  const inMatch = trimmed.match(/^(\S+)\s+in\s+\((.+)\)\s*$/i);
  if (inMatch?.[1] && inMatch[2] !== undefined) {
    const values = parseInValues(inMatch[2]);
    if (values === null) {
      return null;
    }
    return { id: nanoid(), fieldCode: inMatch[1], operator: 'in', value: values };
  }

  const notLikeMatch = trimmed.match(/^(\S+)\s+not\s+like\s+"((?:[^"\\]|\\.)*)"\s*$/i);
  if (notLikeMatch?.[1] && notLikeMatch[2] !== undefined) {
    return {
      id: nanoid(),
      fieldCode: notLikeMatch[1],
      operator: 'not like',
      value: unescapeQueryString(notLikeMatch[2]),
    };
  }

  const likeMatch = trimmed.match(/^(\S+)\s+like\s+"((?:[^"\\]|\\.)*)"\s*$/i);
  if (likeMatch?.[1] && likeMatch[2] !== undefined) {
    return {
      id: nanoid(),
      fieldCode: likeMatch[1],
      operator: 'like',
      value: unescapeQueryString(likeMatch[2]),
    };
  }

  const compFuncMatch = trimmed.match(/^(\S+)\s*(!=|>=|<=|=|>|<)\s*([A-Z_]+\(.*?\))\s*$/);
  if (compFuncMatch?.[1] && compFuncMatch[2] && compFuncMatch[3] !== undefined) {
    return {
      id: nanoid(),
      fieldCode: compFuncMatch[1],
      operator: compFuncMatch[2] as OperatorType,
      value: compFuncMatch[3],
    };
  }

  const compMatch = trimmed.match(/^(\S+)\s*(!=|>=|<=|=|>|<)\s*"((?:[^"\\]|\\.)*)"\s*$/);
  if (compMatch?.[1] && compMatch[2] && compMatch[3] !== undefined) {
    return {
      id: nanoid(),
      fieldCode: compMatch[1],
      operator: compMatch[2] as OperatorType,
      value: unescapeQueryString(compMatch[3]),
    };
  }

  const compNumMatch = trimmed.match(/^(\S+)\s*(!=|>=|<=|=|>|<)\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (compNumMatch?.[1] && compNumMatch[2] && compNumMatch[3] !== undefined) {
    return {
      id: nanoid(),
      fieldCode: compNumMatch[1],
      operator: compNumMatch[2] as OperatorType,
      value: compNumMatch[3],
    };
  }

  return null;
};

export const hasWrappingParentheses = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed.startsWith('(') || !trimmed.endsWith(')')) {
    return false;
  }

  let depth = 0;
  let inQuote = false;

  for (let index = 0; index < trimmed.length; index++) {
    const char = trimmed[index];

    if (char === '"' && !isEscaped(trimmed, index)) {
      inQuote = !inQuote;
      continue;
    }

    if (inQuote) {
      continue;
    }

    if (char === '(') {
      depth++;
      continue;
    }

    if (char === ')') {
      depth--;
      if (depth === 0 && index < trimmed.length - 1) {
        return false;
      }
    }
  }

  return depth === 0 && !inQuote;
};

export const unwrapParentheses = (value: string): string => {
  let trimmed = value.trim();

  while (hasWrappingParentheses(trimmed)) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  return trimmed;
};

export const splitByTopLevelJoin = (query: string): QuerySegment[] | null => {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const parts: QuerySegment[] = [];
  let depth = 0;
  let inQuote = false;
  let current = '';
  let nextJoin: LogicalJoin | undefined;

  let index = 0;
  while (index < trimmed.length) {
    const char = trimmed[index];

    if (char === '"' && !isEscaped(trimmed, index)) {
      inQuote = !inQuote;
      current += char;
      index++;
      continue;
    }

    if (!inQuote) {
      if (char === '(') {
        depth++;
        current += char;
        index++;
        continue;
      }

      if (char === ')') {
        depth--;
        if (depth < 0) {
          return null;
        }
        current += char;
        index++;
        continue;
      }

      if (depth === 0) {
        const separator = trimmed.slice(index).match(/^\s+(and|or)\s+/i);
        if (separator?.[1]) {
          const expression = current.trim();
          if (!expression) {
            return null;
          }
          parts.push({ expression, joinWithPrevious: nextJoin });
          current = '';
          nextJoin = separator[1].toLowerCase() as LogicalJoin;
          index += separator[0].length;
          continue;
        }
      }
    }

    current += char;
    index++;
  }

  if (depth !== 0 || inQuote) {
    return null;
  }

  const expression = current.trim();
  if (!expression) {
    return null;
  }

  parts.push({ expression, joinWithPrevious: nextJoin });
  return parts;
};

export const parseConditionGroup = (
  expression: string,
  joinWithPrevious?: LogicalJoin
): QueryGroup | null => {
  const unwrapped = unwrapParentheses(expression);
  const parts = splitByTopLevelJoin(unwrapped);
  if (!parts || parts.length === 0) {
    return null;
  }

  if (parts.length === 1) {
    const firstPart = parts[0];
    if (!firstPart) {
      return null;
    }
    const condition = parseSingleCondition(firstPart.expression);
    if (!condition) {
      return null;
    }
    return {
      id: nanoid(),
      conditions: [condition],
      innerJoin: 'and',
      joinWithPrevious,
    };
  }

  const innerJoin = parts[1]?.joinWithPrevious;
  if (!innerJoin || parts.slice(1).some((part) => part.joinWithPrevious !== innerJoin)) {
    return null;
  }

  const conditions = parts
    .map((part) => parseSingleCondition(part.expression))
    .filter(Boolean) as QueryCondition[];
  if (conditions.length !== parts.length) {
    return null;
  }

  return {
    id: nanoid(),
    conditions,
    innerJoin,
    joinWithPrevious,
  };
};

export const parseQuery = (query: string): BuilderState | null => {
  const trimmed = query.trim();
  if (!trimmed) {
    return getNewBuilderState();
  }

  if (hasUnsupportedClause(trimmed)) {
    return null;
  }

  const topLevelParts = splitByTopLevelJoin(trimmed);
  if (!topLevelParts) {
    return null;
  }

  if (topLevelParts.length === 0) {
    return getNewBuilderState();
  }

  if (topLevelParts.length > 1) {
    const outerJoins = topLevelParts
      .slice(1)
      .map((part) => part.joinWithPrevious)
      .filter(Boolean) as LogicalJoin[];
    const firstOuterJoin = outerJoins[0];
    const canMergeIntoSingleGroup =
      firstOuterJoin !== undefined &&
      outerJoins.every((join) => join === firstOuterJoin) &&
      topLevelParts.every((part) => !hasWrappingParentheses(part.expression));

    if (canMergeIntoSingleGroup) {
      const conditions = topLevelParts
        .map((part) => parseSingleCondition(part.expression))
        .filter(Boolean) as QueryCondition[];
      if (conditions.length !== topLevelParts.length) {
        return null;
      }
      return {
        groups: [
          {
            id: nanoid(),
            conditions,
            innerJoin: firstOuterJoin,
          },
        ],
      };
    }
  }

  const groups = topLevelParts
    .map((part) => parseConditionGroup(part.expression, part.joinWithPrevious))
    .filter(Boolean) as QueryGroup[];

  if (groups.length !== topLevelParts.length) {
    return null;
  }

  return normalizeBuilderState({ groups });
};

export const getBuilderStateFromQuery = (query: string): BuilderState => {
  const parsed = parseQuery(query);
  if (!parsed || parsed.groups.length === 0) {
    return getNewBuilderState();
  }
  return normalizeBuilderState(parsed);
};

export const buildConditionQuery = (condition: QueryCondition): string | null => {
  if (!condition.fieldCode) return null;

  if (condition.operator === 'is') return `${condition.fieldCode} is empty`;
  if (condition.operator === 'is not') return `${condition.fieldCode} is not empty`;
  if (!condition.value) return null;

  if (condition.operator === 'in' || condition.operator === 'not in') {
    const values = condition.value
      .split('\n')
      .map((value) => value.trim())
      .filter(Boolean);
    if (values.length === 0) return null;
    const formatted = values
      .map((value) => (isFunctionValue(value) ? value : `"${escapeQueryString(value)}"`))
      .join(', ');
    return `${condition.fieldCode} ${condition.operator} (${formatted})`;
  }

  if (condition.operator === 'like' || condition.operator === 'not like') {
    return `${condition.fieldCode} ${condition.operator} "${escapeQueryString(condition.value)}"`;
  }

  if (isFunctionValue(condition.value)) {
    return `${condition.fieldCode} ${condition.operator} ${condition.value.trim()}`;
  }

  if (/^-?\d+(\.\d+)?$/.test(condition.value)) {
    return `${condition.fieldCode} ${condition.operator} ${condition.value}`;
  }

  return `${condition.fieldCode} ${condition.operator} "${escapeQueryString(condition.value)}"`;
};

export const buildQuery = (state: BuilderState): string => {
  const normalizedState = normalizeBuilderState(state);
  const groupQueries = normalizedState.groups.reduce<
    Array<{ query: string; joinWithPrevious?: LogicalJoin; isCompound: boolean }>
  >((result, group) => {
    const conditionQueries = group.conditions.map(buildConditionQuery).filter(Boolean) as string[];

    if (conditionQueries.length === 0) {
      return result;
    }

    result.push({
      query:
        conditionQueries.length === 1
          ? (conditionQueries[0] ?? '')
          : conditionQueries.join(` ${group.innerJoin} `),
      joinWithPrevious: group.joinWithPrevious,
      isCompound: conditionQueries.length > 1,
    });
    return result;
  }, []);

  const hasMultipleGroups = groupQueries.length > 1;

  return groupQueries.reduce((result, group, index) => {
    const query = hasMultipleGroups && group.isCompound ? `(${group.query})` : group.query;
    if (index === 0) {
      return query;
    }

    return `${result} ${group.joinWithPrevious ?? 'or'} ${query}`;
  }, '');
};
