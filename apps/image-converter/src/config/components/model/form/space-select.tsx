import { Skeleton, SpaceCombobox } from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppSpaceFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';

const spaceIdAtom = getConditionPropertyAtom('targetSpaceId');

const handleSpaceIdChange = atom(null, (_, set, newValue: string) => {
  set(spaceIdAtom, newValue);
});

const Component: FC = () => {
  const spaces = useAtomValue(currentAppSpaceFieldsAtom);
  const spaceId = useAtomValue(spaceIdAtom);
  const onChange = useSetAtom(handleSpaceIdChange);

  return (
    <SpaceCombobox
      spaceIds={spaces.map((space) => space.elementId).filter((id): id is string => Boolean(id))}
      value={spaceId}
      label='対象スペース'
      width='lg'
      onChange={onChange}
    />
  );
};

const TargetSpaceIdForm: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default TargetSpaceIdForm;
