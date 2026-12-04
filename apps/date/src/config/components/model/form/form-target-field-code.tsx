import { JotaiFieldSelect } from '@repo/jotai';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { fieldSubtableCodeMapAtom, targetFieldsAtom } from '@/config/states/kintone';
import {
  adjustmentsAtom,
  basisFieldCodeAtom,
  targetFieldCodeAtom,
  targetSubtableCodeAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const handleTargetFieldCodeChangeAtom = atom(null, async (get, set, value: string) => {
  const subtableMap = await get(fieldSubtableCodeMapAtom);
  const nextSubtableCode = subtableMap.get(value) ?? '';

  set(targetFieldCodeAtom, value);
  set(targetSubtableCodeAtom, nextSubtableCode);

  // 別のサブテーブルに属する基準フィールド・調整値フィールドはスコープ外になるためクリアする
  // （トップレベルフィールドおよび同じサブテーブル内のフィールドは維持する）
  const currentBasisFieldCode = get(basisFieldCodeAtom);
  if (currentBasisFieldCode) {
    const basisSubtableCode = subtableMap.get(currentBasisFieldCode) ?? '';
    if (basisSubtableCode !== '' && basisSubtableCode !== nextSubtableCode) {
      set(basisFieldCodeAtom, '');
    }
  }

  const currentAdjustments = get(adjustmentsAtom);
  const hasOutOfScopeAdjustmentField = currentAdjustments.some((adj) => {
    if (!adj.basisFieldCode) {
      return false;
    }
    const adjSubtableCode = subtableMap.get(adj.basisFieldCode) ?? '';
    return adjSubtableCode !== '' && adjSubtableCode !== nextSubtableCode;
  });
  if (hasOutOfScopeAdjustmentField) {
    set(
      adjustmentsAtom,
      currentAdjustments.map((adj) => {
        if (!adj.basisFieldCode) {
          return adj;
        }
        const adjSubtableCode = subtableMap.get(adj.basisFieldCode) ?? '';
        if (adjSubtableCode !== '' && adjSubtableCode !== nextSubtableCode) {
          return { ...adj, basisFieldCode: '' };
        }
        return adj;
      })
    );
  }
});

export default function TargetFieldCodeForm() {
  const fieldCode = useAtomValue(targetFieldCodeAtom);
  const onChange = useSetAtom(handleTargetFieldCodeChangeAtom);

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={targetFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.targetFieldCode.label')}
      placeholder={t('config.condition.targetFieldCode.placeholder')}
    />
  );
}
