import type { Atom } from 'jotai';

export type KanbanAuthResult = {
  authorized: boolean;
  errorMessage?: string;
};

export type KanbanEdition = {
  readonly id: 'oss' | 'plus';
  readonly bannerUrl: string;
  readonly features: {
    readonly search: boolean;
    readonly filters: boolean;
  };
  readonly authAtom: Atom<Promise<KanbanAuthResult>>;
};
