import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { t } from '@/lib/i18n';
import { appFieldsAtom } from '../../../states/kintone';
import { getConditionPropertyAtom } from '../../../states/plugin';

const targetFieldCodeAtom = getConditionPropertyAtom('targetFieldCode');

function TargetFieldSelectComponent() {
  const fields = useAtomValue(appFieldsAtom);
  const [fieldCode, onChange] = useAtom(targetFieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      label={t('config.condition.targetFieldCode.title')}
      width='lg'
      onChange={(code) => onChange(code)}
    />
  );
}

export default function TargetFieldSelect() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <TargetFieldSelectComponent />
    </Suspense>
  );
}
