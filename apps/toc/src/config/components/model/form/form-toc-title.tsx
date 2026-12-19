import { Skeleton, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { tocTitleAtom } from '../../../states/plugin';

const Component: FC = () => {
  const [value, setValue] = useAtom(tocTitleAtom);

  return (
    <TextField
      label='目次のタイトル'
      width='lg'
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
