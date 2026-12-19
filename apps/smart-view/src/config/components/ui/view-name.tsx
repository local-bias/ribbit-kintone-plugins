import { Skeleton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { customViewsAtom } from '../../states/kintone';
import { viewIdAtom } from '../../states/plugin';

const Component: FC = () => {
  const views = useAtomValue(customViewsAtom);
  const viewId = useAtomValue(viewIdAtom);

  const found = Object.values(views).find((view) => view.id === viewId);

  if (!found) {
    return null;
  }

  return <> ({found.name})</>;
};

const Container: FC = () => {
  return (
    <Suspense fallback={<Skeleton width='sm' height='sm' />}>
      <Component />
    </Suspense>
  );
};

export default Container;
