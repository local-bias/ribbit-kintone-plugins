import { atom } from '@repo/jotai';
import { getRecordId } from '@/lib/kintone';
import { filteredTableRowsAtom } from './records';

export const recordNavigationRecordIdsAtom = atom<string[]>((get) =>
  get(filteredTableRowsAtom).map(({ record }) => getRecordId(record))
);
