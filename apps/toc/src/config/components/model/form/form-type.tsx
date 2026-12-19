import { Radio, RadioGroup, Skeleton } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { typeAtom } from '../../../states/plugin';

const Component: FC = () => {
  const [value, setValue] = useAtom(typeAtom);

  const onValueChange = (newValue: string) => {
    if (newValue === 'sticky-left' || newValue === 'sidebar-right') {
      setValue(newValue);
    }
  };

  return (
    <RadioGroup value={value} onValueChange={onValueChange} aria-label='表示タイプ'>
      <Radio value='sticky-left' label='左固定表示' />
      <Radio value='sidebar-right' label='右サイドバー表示' />
    </RadioGroup>
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='md' height='lg' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
