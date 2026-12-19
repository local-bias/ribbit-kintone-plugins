import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { textFieldsAtom } from '../../../states/kintone';
import { getConditionPropertyAtom } from '../../../states/plugin';

const state = getConditionPropertyAtom('targetField');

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

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
