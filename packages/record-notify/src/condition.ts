import type { NotifyCondition, NotifyRuleBase } from './schema';
import { fieldValueToList, type NotifyRecordLike } from './value';

/**
 * 1 つの条件をレコードに当てはめる。フィールドコードが空の条件は「一致」とみなす（未設定の行を無視する）。
 */
export const evaluateCondition = (
  record: NotifyRecordLike,
  condition: NotifyCondition
): boolean => {
  if (!condition.fieldCode) {
    return true;
  }
  const values = fieldValueToList(record[condition.fieldCode]);
  const expected = condition.value.trim();
  switch (condition.operator) {
    case 'equals':
      return values.some((value) => value === expected);
    case 'notEquals':
      return !values.some((value) => value === expected);
    case 'contains':
      return values.some((value) => value.includes(expected));
    case 'notContains':
      return !values.some((value) => value.includes(expected));
    case 'empty':
      return values.length === 0;
    case 'notEmpty':
      return values.length > 0;
    default:
      return false;
  }
};

/**
 * ルールの絞り込み条件をすべて（または いずれか）満たすか。条件がなければ常に一致。
 */
export const evaluateConditions = (
  record: NotifyRecordLike,
  rule: Pick<NotifyRuleBase, 'conditions' | 'conditionJoin'>
): boolean => {
  const active = rule.conditions.filter((condition) => condition.fieldCode !== '');
  if (active.length === 0) {
    return true;
  }
  return rule.conditionJoin === 'or'
    ? active.some((condition) => evaluateCondition(record, condition))
    : active.every((condition) => evaluateCondition(record, condition));
};
