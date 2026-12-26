import { Skeleton } from '@repo/design-system';
import type { FC } from 'react';
import { BoardFrame } from './board-frame';
import { MaximizeButton } from './maximize-button';

const SKELETON_COLUMNS = [
  { id: 'col-1', cards: ['c1', 'c2', 'c3'] },
  { id: 'col-2', cards: ['c1', 'c2'] },
  { id: 'col-3', cards: ['c1'] },
  { id: 'col-4', cards: ['c1'] },
] as const;

export const KanbanSkeleton: FC = () => {
  return (
    <BoardFrame>
      <div className='flex items-center justify-between gap-3 border-b border-hairline bg-surface px-4 py-2.5'>
        <Skeleton width='md' height='md' />
        {/* 全画面表示のまま読み込みが長引いても、kintone の画面へ戻れるようにする */}
        <MaximizeButton />
      </div>
      <div className='flex min-h-0 flex-1 gap-3 overflow-hidden p-4'>
        {SKELETON_COLUMNS.map((col) => (
          <div
            key={col.id}
            className='flex w-75 max-w-[85%] shrink-0 flex-col overflow-hidden rounded-control border border-hairline bg-surface-subtle'
          >
            <div className='flex items-center justify-between gap-2.5 border-b border-hairline bg-surface px-4 py-3'>
              <Skeleton width='sm' height='sm' />
            </div>
            <div className='flex flex-col gap-2 p-2.5'>
              {col.cards.map((cardId) => (
                <Skeleton key={cardId} width='full' height='lg' />
              ))}
            </div>
          </div>
        ))}
      </div>
    </BoardFrame>
  );
};
