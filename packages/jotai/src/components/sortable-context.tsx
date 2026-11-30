import { SortableContext } from '@dnd-kit/sortable';
import { Atom, useAtomValue } from 'jotai';
import { PropsWithChildren } from 'react';

type Props<T extends { id: string }> = {
  atom: Atom<T[]>;
};

export const JotaiSortableContext = <T extends { id: string }>({
  children,
  atom,
}: PropsWithChildren<Props<T>>) => {
  const items = useAtomValue(atom);
  return <SortableContext items={items}>{children}</SortableContext>;
};
