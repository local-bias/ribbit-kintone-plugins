import { FieldCombobox, Skeleton } from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { fieldSubtableCodeMapAtom, targetFieldComboboxItemsAtom } from '@/config/states/kintone';
import {
  calculationsAtom,
  targetFieldCodeAtom,
  targetSubtableCodeAtom,
} from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { DateCalculation } from '@/schema/plugin-config';

const isOutOfScopeField = (
  fieldCode: string,
  subtableMap: Map<string, string>,
  nextSubtableCode: string,
  explicitSubtableCode?: string
): boolean => {
  if (!fieldCode) {
    return false;
  }
  const fieldSubtableCode = subtableMap.get(fieldCode) ?? explicitSubtableCode ?? '';
  return fieldSubtableCode !== '' && fieldSubtableCode !== nextSubtableCode;
};

/**
 * 対象フィールドのスコープ変更に伴い、別サブテーブルに属する参照フィールドをクリア・除外します。
 * （トップレベルフィールドおよび同一サブテーブル内のフィールドは維持します）
 */
export const sanitizeCalculationsForSubtableScope = (
  calculations: DateCalculation[],
  subtableMap: Map<string, string>,
  nextSubtableCode: string
): DateCalculation[] => {
  let hasChanged = false;

  const nextCalculations = calculations.map((calc) => {
    let calcChanged = false;

    let nextBasisFieldCode = calc.basisFieldCode;
    if (isOutOfScopeField(calc.basisFieldCode, subtableMap, nextSubtableCode)) {
      nextBasisFieldCode = '';
      calcChanged = true;
    }

    const nextAdjustments = calc.adjustments.map((adj) => {
      if (isOutOfScopeField(adj.basisFieldCode, subtableMap, nextSubtableCode)) {
        calcChanged = true;
        return { ...adj, basisFieldCode: '' };
      }
      return adj;
    });

    const nextMatchConditions = calc.matchConditions.filter((mc) => {
      const outOfScope = isOutOfScopeField(
        mc.fieldCode,
        subtableMap,
        nextSubtableCode,
        mc.subtableCode
      );
      if (outOfScope) {
        calcChanged = true;
      }
      return !outOfScope;
    });

    if (!calcChanged) {
      return calc;
    }
    hasChanged = true;
    return {
      ...calc,
      basisFieldCode: nextBasisFieldCode,
      adjustments: nextAdjustments,
      matchConditions: nextMatchConditions,
    };
  });

  return hasChanged ? nextCalculations : calculations;
};

const handleTargetFieldCodeChangeAtom = atom(null, async (get, set, value: string) => {
  const subtableMap = await get(fieldSubtableCodeMapAtom);
  const nextSubtableCode = subtableMap.get(value) ?? '';

  set(targetFieldCodeAtom, value);
  set(targetSubtableCodeAtom, nextSubtableCode);

  const currentCalculations = get(calculationsAtom);
  const nextCalculations = sanitizeCalculationsForSubtableScope(
    currentCalculations,
    subtableMap,
    nextSubtableCode
  );
  if (nextCalculations !== currentCalculations) {
    set(calculationsAtom, nextCalculations);
  }
});

function TargetFieldCodeCombobox() {
  const fields = useAtomValue(targetFieldComboboxItemsAtom);
  const fieldCode = useAtomValue(targetFieldCodeAtom);
  const onChange = useSetAtom(handleTargetFieldCodeChangeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => void onChange(nextCode)}
      label={t('config.condition.targetFieldCode.label')}
      placeholder={t('config.condition.targetFieldCode.placeholder')}
      width='lg'
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
    />
  );
}

export default function TargetFieldCodeForm() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <TargetFieldCodeCombobox />
    </Suspense>
  );
}
