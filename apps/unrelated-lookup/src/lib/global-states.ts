import { atom } from 'jotai';

export { handleLoadingEndAtom, handleLoadingStartAtom, loadingAtom } from '@repo/jotai';

export const warningListAtom = atom<string[]>([]);

export const handleWarningListAddAtom = atom(null, (_, set, warning: string) => {
  set(warningListAtom, (list) => {
    if (list.includes(warning)) {
      return list;
    }
    return [...list, warning];
  });
});
