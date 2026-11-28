import { lookupEdition } from '#edition';
import { useAtomValue } from '@repo/jotai';
import { conditionTypeAtom } from '@/config/states/plugin';
import Single from './single';
import Subtable from './subtable';

export default function CopiesForm() {
  const conditionType = useAtomValue(conditionTypeAtom);

  if (lookupEdition.features.subtable && conditionType === 'subtable') {
    return <Subtable />;
  }
  return <Single />;
}
