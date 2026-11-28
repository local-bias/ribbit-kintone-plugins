import { getFieldValueAsString } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { atomFamily } from 'jotai-family';
import type { LookupToggleOperator, PluginCondition } from '@/schema/plugin-config';
import { currentFieldAtom } from '../embedding-lookup-button/states/kintone';
import { pluginConditionAtom } from '../embedding-lookup-button/states/plugin';
import { validPluginConditionsAtom } from '../states';

/**
 * 単一のルックアップトグル条件を評価する
 */
const evaluateRule = (
  fieldValue: string,
  operator: LookupToggleOperator,
  ruleValue: string
): boolean => {
  switch (operator) {
    case 'equal':
      return fieldValue === ruleValue;
    case 'notEqual':
      return fieldValue !== ruleValue;
    case 'contains':
      return fieldValue.includes(ruleValue);
    case 'notContains':
      return !fieldValue.includes(ruleValue);
    default:
      return true;
  }
};

/**
 * ルックアップトグル条件をすべて評価し、ルックアップ設定がアクティブであるかを返す
 * AND条件: すべてのルールを満たす場合にtrue
 */
export const evaluateLookupToggleRules = (
  condition: PluginCondition,
  getFieldValue: (fieldCode: string) => string
): boolean => {
  if (!condition.isLookupToggleEnabled) {
    return true;
  }

  const validRules = condition.lookupToggleRules.filter((rule) => rule.fieldCode);
  if (validRules.length === 0) {
    return true;
  }

  return validRules.every((rule) => {
    const fieldValue = getFieldValue(rule.fieldCode);
    return evaluateRule(fieldValue, rule.operator, rule.value);
  });
};

/**
 * 指定した条件がルックアップトグルで有効であるかどうかを示すAtom
 * 条件自身のルールを評価し、同一のdstFieldに対して複数の条件がある場合は優先度で判定する
 * 優先度: conditions配列の後ろにあるほど優先度が高い
 */
export const isLookupToggleActiveAtom = atomFamily((conditionId: string) =>
  atom((get) => {
    const condition = get(pluginConditionAtom(conditionId));
    const allConditions = get(validPluginConditionsAtom);

    /**
     * 同じ対象フィールドを持つ条件を取得する
     */
    const getDstFieldCode = (c: PluginCondition) =>
      c.type === 'single' ? c.dstField : c.dstInsubtableFieldCode;

    const targetFieldCode = getDstFieldCode(condition);
    const sameFieldConditions = allConditions.filter(
      (c) => getDstFieldCode(c) === targetFieldCode && c.type === condition.type
    );

    // 同一フィールドに対する設定が1つしかない、かつトグル無効なら常にアクティブ
    if (sameFieldConditions.length <= 1 && !condition.isLookupToggleEnabled) {
      return true;
    }

    // 全条件のルールを評価するためのヘルパー
    const getFieldValueString = (fieldCode: string): string => {
      const field = get(currentFieldAtom(fieldCode));
      return field ? getFieldValueAsString(field) : '';
    };

    // トグル無効の場合、この条件自身は「常にマッチ」として扱う
    const selfMatched = evaluateLookupToggleRules(condition, getFieldValueString);

    if (!selfMatched) {
      return false;
    }

    // 同一フィールドの条件のうち、自分より後ろに位置する条件でマッチするものがあればfalse
    const myIndex = allConditions.findIndex((c) => c.id === conditionId);
    const higherPriorityConditions = sameFieldConditions.filter((c) => {
      const idx = allConditions.findIndex((ac) => ac.id === c.id);
      return idx > myIndex;
    });

    for (const higherCondition of higherPriorityConditions) {
      const higherMatched = evaluateLookupToggleRules(higherCondition, getFieldValueString);
      if (higherMatched) {
        // より優先度の高い条件がマッチしているので、この条件は非アクティブ
        return false;
      }
    }

    return true;
  })
);
