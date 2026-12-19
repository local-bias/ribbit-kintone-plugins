import { Skeleton, ViewCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { customizeViewsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';

const state = getConditionPropertyAtom('wordCloudViewId');

const Component: FC = () => {
  const views = useAtomValue(customizeViewsAtom);
  const [viewId, setViewId] = useAtom(state);

  return (
    <ViewCombobox
      views={views}
      value={viewId}
      label='一覧の名前'
      width='lg'
      onChange={(nextId) => setViewId(nextId)}
    />
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
