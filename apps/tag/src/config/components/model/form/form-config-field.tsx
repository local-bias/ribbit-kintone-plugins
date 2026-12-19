import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { textFieldsAtom } from '../../../states/kintone';
import { getConditionPropertyAtom } from '../../../states/plugin';

const state = getConditionPropertyAtom('configField');

const Component: FC = () => {
  const fields = useAtomValue(textFieldsAtom);
  const [targetField, setTargetField] = useAtom(state);

  return (
    <FieldCombobox
      fields={fields}
      value={targetField}
      label='フィールド名(フィールドコード)'
      width='lg'
      onChange={(code) => setTargetField(code)}
    />
  );
};

export default function FieldConfigForm() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <Component />
    </Suspense>
  );
}
