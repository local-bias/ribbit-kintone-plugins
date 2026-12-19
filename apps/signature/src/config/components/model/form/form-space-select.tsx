import { Skeleton, SpaceCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppSpaceFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const targetSpaceIdAtom = getConditionPropertyAtom('targetSpaceId');

const SpaceSelectInner: FC = () => {
  const spaces = useAtomValue(currentAppSpaceFieldsAtom);
  const [spaceId, setSpaceId] = useAtom(targetSpaceIdAtom);

  return (
    <SpaceCombobox
      spaceIds={spaces.map((space) => space.elementId)}
      value={spaceId}
      onChange={setSpaceId}
      label={t('config.form.targetSpace.label')}
      width='lg'
      labels={{ noOptions: t('config.form.targetSpace.empty') }}
    />
  );
};

const TargetSpaceSelectForm: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <SpaceSelectInner />
  </Suspense>
);

export default TargetSpaceSelectForm;
