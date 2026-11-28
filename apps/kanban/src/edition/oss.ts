import { atom } from '@repo/jotai';
import type { KanbanAuthResult, KanbanEdition } from './contract';

const ossAuthAtom = atom<Promise<KanbanAuthResult>>(async () => ({
  authorized: true,
}));

export const kanbanEdition: KanbanEdition = {
  id: 'oss',
  features: {
    search: false,
    filters: false,
  },
  authAtom: ossAuthAtom,
};
