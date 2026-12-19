import { URL_BANNER } from '@repo/constants';
import { atom } from 'jotai';
import type { KanbanAuthResult, KanbanEdition } from './contract';

const ossAuthAtom = atom<Promise<KanbanAuthResult>>(async () => ({
  authorized: true,
}));

export const kanbanEdition: KanbanEdition = {
  id: 'oss',
  bannerUrl: URL_BANNER,
  features: {
    search: false,
    filters: false,
  },
  authAtom: ossAuthAtom,
};
