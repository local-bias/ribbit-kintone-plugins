import { Skeleton, SpaceCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppSpacesAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';

const fieldPropertyAtom = getConditionPropertyAtom('idRegenerateButtonSpaceId');

const IdRegenerateButtonSpaceIdFormComponent: FC = () => {
  const [spaceId, setSpaceId] = useAtom(fieldPropertyAtom);
  const spaces = useAtomValue(currentAppSpacesAtom);
  const spaceIds = spaces.map((spacer) => spacer.elementId);

  return (
    <SpaceCombobox
      spaceIds={spaceIds}
      value={spaceId}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      label='対象スペースID'
      width='md'
      onChange={setSpaceId}
    />
  );
};

const IdRegenerateButtonSpaceIdPlaceholder: FC = () => {
  return <Skeleton width='lg' height='input' />;
};

const IdRegenerateButtonSpaceIdForm: FC = () => {
  return (
    <Suspense fallback={<IdRegenerateButtonSpaceIdPlaceholder />}>
      <IdRegenerateButtonSpaceIdFormComponent />
    </Suspense>
  );
};

export default IdRegenerateButtonSpaceIdForm;
