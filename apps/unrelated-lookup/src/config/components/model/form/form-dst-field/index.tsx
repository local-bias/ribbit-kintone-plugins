import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { lookupEdition } from '#edition';
import { conditionTypeAtom } from '@/config/states/plugin';
import Single from './single';
import Subtable from './subtable';

const Component: FC = () => {
  const conditionType = useAtomValue(conditionTypeAtom);

  if (lookupEdition.features.subtable && conditionType === 'subtable') {
    return <Subtable />;
  }
  return <Single />;
};

export default Component;
