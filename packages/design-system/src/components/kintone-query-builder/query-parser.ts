import { escapeQueryValue } from '@repo/utils';

let fallbackIdCounter = 0;
const createId = (): string => {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  fallbackIdCounter += 1;
  return `qb-${Date.now()}-${fallbackIdCounter}`;
};

export type QueryOperatorType =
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

export type QueryValueInputType = 'text' | 'multiText' | 'empty' | 'function';

export interface QueryBuilderCondition {
  id: string;
  fieldCode: string;
  operator: QueryOperatorType;
  value: string;
}

export type QueryLogicalJoin = 'and' | 'or';

export interface QueryBuilderGroup {
  id: string;
  conditions: QueryBuilderCondition[];
  innerJoin: QueryLogicalJoin;
  joinWithPrevious?: QueryLogicalJoin;
}

export interface QueryBuilderState {
  groups: QueryBuilderGroup[];
}

export interface QueryKintoneFunction {
  value: string;
  label: string;
}

export interface QuerySegment {
  expression: string;
  joinWithPrevious?: QueryLogicalJoin;
}

const OPERATORS_BY_FIELD_TYPE: Record<string, QueryOperatorType[]> = {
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

const ALL_OPERATORS: QueryOperatorType[] = [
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

const DATE_FUNCTIONS: QueryKintoneFunction[] = [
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

const DATETIME_FUNCTIONS: QueryKintoneFunction[] = [
  { value: 'NOW()', label: 'NOW()' },
  ...DATE_FUNCTIONS,
];

const USER_FUNCTIONS: QueryKintoneFunction[] = [{ value: 'LOGINUSER()', label: 'LOGINUSER()' }];

const ORG_FUNCTIONS: QueryKintoneFunction[] = [
  { value: 'PRIMARY_ORGANIZATION()', label: 'PRIMARY_ORGANIZATION()' },
];

const FUNCTIONS_BY_FIELD_TYPE: Record<string, QueryKintoneFunction[]> = {
  CREATED_TIME: DATETIME_FUNCTIONS,
  UPDATED_TIME: DATETIME_FUNCTIONS,
  DATE: DATE_FUNCTIONS,
  DATETIME: DATETIME_FUNCTIONS,
  CREATOR: USER_FUNCTIONS,
  MODIFIER: USER_FUNCTIONS,
  USER_SELECT: USER_FUNCTIONS,
  ORGANIZATION_SELECT: ORG_FUNCTIONS,
};

export const getOperatorsForQueryFieldType = (
  fieldType: string | undefined
): QueryOperatorType[] => {
  if (!fieldType) return ALL_OPERATORS;
  return OPERATORS_BY_FIELD_TYPE[fieldType] ?? ALL_OPERATORS;
};

export const getFunctionsForQueryFieldType = (
  fieldType: string | undefined
): QueryKintoneFunction[] => {
  if (!fieldType) return [];
  return FUNCTIONS_BY_FIELD_TYPE[fieldType] ?? [];
};

export const getQueryValueInputType = (operator: QueryOperatorType): QueryValueInputType => {
  if (operator === 'is' || operator === 'is not') return 'empty';
  if (operator === 'in' || operator === 'not in') return 'multiText';
  return 'text';
};

export const isQueryFunctionValue = (value: string): boolean =>
  /^[A-Z_]+\([^()]*\)$/.test(value.trim());

export const unescapeQueryString = (value: string): string => value.replace(/\\(["\\])/g, '$1');

export const getNewQueryCondition = (): QueryBuilderCondition => ({
  id: createId(),
  fieldCode: '',
  operator: '=',
  value: '',
});

export const getNewQueryGroup = (joinWithPrevious?: QueryLogicalJoin): QueryBuilderGroup => ({
  id: createId(),
  conditions: [getNewQueryCondition()],
  innerJoin: 'and',
  joinWithPrevious,
});

export const getNewQueryBuilderState = (): QueryBuilderState => ({
  groups: [],
});

export const normalizeQueryBuilderState = (state: QueryBuilderState): QueryBuilderState => ({
  groups: state.groups.map((group, index) => ({
    ...group,
    joinWithPrevious: index === 0 ? undefined : (group.joinWithPrevious ?? 'or'),
  })),
});

export const isQueryEscaped = (value: string, index: number): boolean => {
  let backslashCount = 0;
  for (let cursor = index - 1; cursor >= 0 && value[cursor] === '\\'; cursor--) {
    backslashCount++;
  }
  return backslashCount % 2 === 1;
};

const stripQuotedStrings = (value: string): string | null => {
  let result = '';
  let inQuote = false;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === '"' && !isQueryEscaped(value, i)) {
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

export const hasUnsupportedQueryClause = (query: string): boolean => {
  const stripped = stripQuotedStrings(query);
  if (stripped === null) {
    return false;
  }
  return /\b(?:order\s+by|(?:limit|offset)\s+\d+)\b/i.test(stripped);
};

export const parseQueryInValues = (raw: string): string | null => {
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
    if (!trimmed.slice(cursor).trim()) {
      return null;
    }
  }

  return parts.length > 0 ? parts.join('\n') : null;
};

export const parseSingleQueryCondition = (expr: string): QueryBuilderCondition | null => {
  const trimmed = expr.trim();

  const isNotMatch = trimmed.match(/^(\S+)\s+is\s+not\s+empty\s*$/i);
  if (isNotMatch?.[1]) {
    return { id: createId(), fieldCode: isNotMatch[1], operator: 'is not', value: 'empty' };
  }

  const isMatch = trimmed.match(/^(\S+)\s+is\s+empty\s*$/i);
  if (isMatch?.[1]) {
    return { id: createId(), fieldCode: isMatch[1], operator: 'is', value: 'empty' };
  }

  const notInMatch = trimmed.match(/^(\S+)\s+not\s+in\s+\((.+)\)\s*$/i);
  if (notInMatch?.[1] && notInMatch[2] !== undefined) {
    const values = parseQueryInValues(notInMatch[2]);
    if (values === null) {
      return null;
    }
    return { id: createId(), fieldCode: notInMatch[1], operator: 'not in', value: values };
  }

  const inMatch = trimmed.match(/^(\S+)\s+in\s+\((.+)\)\s*$/i);
  if (inMatch?.[1] && inMatch[2] !== undefined) {
    const values = parseQueryInValues(inMatch[2]);
    if (values === null) {
      return null;
    }
    return { id: createId(), fieldCode: inMatch[1], operator: 'in', value: values };
  }

  const notLikeMatch = trimmed.match(/^(\S+)\s+not\s+like\s+"((?:[^"\\]|\\.)*)"\s*$/i);
  if (notLikeMatch?.[1] && notLikeMatch[2] !== undefined) {
    return {
      id: createId(),
      fieldCode: notLikeMatch[1],
      operator: 'not like',
      value: unescapeQueryString(notLikeMatch[2]),
    };
  }

  const likeMatch = trimmed.match(/^(\S+)\s+like\s+"((?:[^"\\]|\\.)*)"\s*$/i);
  if (likeMatch?.[1] && likeMatch[2] !== undefined) {
    return {
      id: createId(),
      fieldCode: likeMatch[1],
      operator: 'like',
      value: unescapeQueryString(likeMatch[2]),
    };
  }

  const compFuncMatch = trimmed.match(/^(\S+)\s*(!=|>=|<=|=|>|<)\s*([A-Z_]+\(.*?\))\s*$/);
  if (compFuncMatch?.[1] && compFuncMatch[2] && compFuncMatch[3] !== undefined) {
    return {
      id: createId(),
      fieldCode: compFuncMatch[1],
      operator: compFuncMatch[2] as QueryOperatorType,
      value: compFuncMatch[3],
    };
  }

  const compMatch = trimmed.match(/^(\S+)\s*(!=|>=|<=|=|>|<)\s*"((?:[^"\\]|\\.)*)"\s*$/);
  if (compMatch?.[1] && compMatch[2] && compMatch[3] !== undefined) {
    return {
      id: createId(),
      fieldCode: compMatch[1],
      operator: compMatch[2] as QueryOperatorType,
      value: unescapeQueryString(compMatch[3]),
    };
  }

  const compNumMatch = trimmed.match(/^(\S+)\s*(!=|>=|<=|=|>|<)\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (compNumMatch?.[1] && compNumMatch[2] && compNumMatch[3] !== undefined) {
    return {
      id: createId(),
      fieldCode: compNumMatch[1],
      operator: compNumMatch[2] as QueryOperatorType,
      value: compNumMatch[3],
    };
  }

  return null;
};

const hasWrappingParentheses = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed.startsWith('(') || !trimmed.endsWith(')')) {
    return false;
  }

  let depth = 0;
  let inQuote = false;

  for (let index = 0; index < trimmed.length; index++) {
    const char = trimmed[index];

    if (char === '"' && !isQueryEscaped(trimmed, index)) {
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

const unwrapParentheses = (value: string): string => {
  let trimmed = value.trim();
  while (hasWrappingParentheses(trimmed)) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const splitByTopLevelJoin = (query: string): QuerySegment[] | null => {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const parts: QuerySegment[] = [];
  let depth = 0;
  let inQuote = false;
  let current = '';
  let nextJoin: QueryLogicalJoin | undefined;

  let index = 0;
  while (index < trimmed.length) {
    const char = trimmed[index];

    if (char === '"' && !isQueryEscaped(trimmed, index)) {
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
          nextJoin = separator[1].toLowerCase() as QueryLogicalJoin;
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

const parseConditionGroup = (
  expression: string,
  joinWithPrevious?: QueryLogicalJoin
): QueryBuilderGroup | null => {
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
    const condition = parseSingleQueryCondition(firstPart.expression);
    if (!condition) {
      return null;
    }
    return {
      id: createId(),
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
    .map((part) => parseSingleQueryCondition(part.expression))
    .filter(Boolean) as QueryBuilderCondition[];
  if (conditions.length !== parts.length) {
    return null;
  }

  return {
    id: createId(),
    conditions,
    innerJoin,
    joinWithPrevious,
  };
};

export const parseKintoneQuery = (query: string): QueryBuilderState | null => {
  const trimmed = query.trim();
  if (!trimmed) {
    return getNewQueryBuilderState();
  }

  if (hasUnsupportedQueryClause(trimmed)) {
    return null;
  }

  const topLevelParts = splitByTopLevelJoin(trimmed);
  if (!topLevelParts) {
    return null;
  }

  if (topLevelParts.length === 0) {
    return getNewQueryBuilderState();
  }

  if (topLevelParts.length > 1) {
    const outerJoins = topLevelParts
      .slice(1)
      .map((part) => part.joinWithPrevious)
      .filter(Boolean) as QueryLogicalJoin[];
    const firstOuterJoin = outerJoins[0];
    const canMergeIntoSingleGroup =
      firstOuterJoin !== undefined &&
      outerJoins.every((join) => join === firstOuterJoin) &&
      topLevelParts.every((part) => !hasWrappingParentheses(part.expression));

    if (canMergeIntoSingleGroup) {
      const conditions = topLevelParts
        .map((part) => parseSingleQueryCondition(part.expression))
        .filter(Boolean) as QueryBuilderCondition[];
      if (conditions.length !== topLevelParts.length) {
        return null;
      }
      return {
        groups: [
          {
            id: createId(),
            conditions,
            innerJoin: firstOuterJoin,
          },
        ],
      };
    }
  }

  const groups = topLevelParts
    .map((part) => parseConditionGroup(part.expression, part.joinWithPrevious))
    .filter(Boolean) as QueryBuilderGroup[];

  if (groups.length !== topLevelParts.length) {
    return null;
  }

  return normalizeQueryBuilderState({ groups });
};

export const buildSingleQueryCondition = (condition: QueryBuilderCondition): string | null => {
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
      .map((value) => (isQueryFunctionValue(value) ? value : `"${escapeQueryValue(value)}"`))
      .join(', ');
    return `${condition.fieldCode} ${condition.operator} (${formatted})`;
  }

  if (condition.operator === 'like' || condition.operator === 'not like') {
    return `${condition.fieldCode} ${condition.operator} "${escapeQueryValue(condition.value)}"`;
  }

  if (isQueryFunctionValue(condition.value)) {
    return `${condition.fieldCode} ${condition.operator} ${condition.value.trim()}`;
  }

  if (/^-?\d+(\.\d+)?$/.test(condition.value)) {
    return `${condition.fieldCode} ${condition.operator} ${condition.value}`;
  }

  return `${condition.fieldCode} ${condition.operator} "${escapeQueryValue(condition.value)}"`;
};

export const buildKintoneQuery = (state: QueryBuilderState): string => {
  const normalizedState = normalizeQueryBuilderState(state);
  const groupQueries = normalizedState.groups.reduce<
    Array<{ query: string; joinWithPrevious?: QueryLogicalJoin; isCompound: boolean }>
  >((result, group) => {
    const conditionQueries = group.conditions
      .map(buildSingleQueryCondition)
      .filter(Boolean) as string[];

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
