import { atom } from '@repo/jotai';

const loadingCountAtom = atom<number>(0);

export const loadingAtom = atom((get) => get(loadingCountAtom) > 0);

export const loadingStartAtom = atom(null, (_, set) => {
  set(loadingCountAtom, (count) => count + 1);
});

export const loadingEndAtom = atom(null, (_, set) => {
  set(loadingCountAtom, (count) => Math.max(count - 1, 0));
});

export const warningListAtom = atom<string[]>([]);

export const handleWarningListAddAtom = atom(null, (_, set, warning: string) => {
  set(warningListAtom, (list) => {
    if (list.includes(warning)) {
      return list;
    }
    return [...list, warning];
  });
});
