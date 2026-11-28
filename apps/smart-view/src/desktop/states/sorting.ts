import { atom } from '@repo/jotai';

export type Sorting = {
  field: string;
  order: 'desc' | 'asc';
  /**
   * 結合先アプリのフィールドでソートする場合の結合条件ID。
   * 自アプリのフィールドでソートする場合は undefined。
   */
  joinConditionId?: string;
};

export const sortingAtom = atom<Sorting>({ field: '', order: 'desc' });
