import type { Atom } from '@repo/jotai';

export type KanbanAuthResult = {
  authorized: boolean;
  errorMessage?: string;
};

export type KanbanEdition = {
  readonly id: 'oss' | 'plus';
  readonly features: {
    readonly search: boolean;
    readonly filters: boolean;
  };
  readonly authAtom: Atom<Promise<KanbanAuthResult>>;
};
