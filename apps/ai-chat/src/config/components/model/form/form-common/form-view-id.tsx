import { Skeleton, ViewCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { customViewsState } from '@/config/states/kintone';
import { viewIdAtom } from '@/config/states/plugin';

function ViewIdInput() {
  const views = useAtomValue(customViewsState);
  const [viewId, setViewId] = useAtom(viewIdAtom);

  return (
    <ViewCombobox
      label='一覧の名前'
      views={views}
      value={viewId}
      width='md'
      onChange={(nextId) => setViewId(nextId)}
    />
  );
}

export default function FormViewId() {
  return (
    <Suspense fallback={<Skeleton width='md' height='input' />}>
      <ViewIdInput />
    </Suspense>
  );
}
