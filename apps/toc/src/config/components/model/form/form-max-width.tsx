import { NullableNumberField, Skeleton } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { maxWidthAtom } from '../../../states/plugin';

const Component: FC = () => {
  const [value, setValue] = useAtom(maxWidthAtom);

  return (
    <NullableNumberField
      label='最大幅'
      width='sm'
      min={0}
      value={value}
      onValueChange={setValue}
      endAdornment='px'
      placeholder='指定なし'
    />
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='sm' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
