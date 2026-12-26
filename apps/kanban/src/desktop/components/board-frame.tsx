import type { FC, ReactNode } from 'react';
import { attachBoardViewport } from '../lib/board-viewport';

/** ボード全体を画面内に収める枠。スクロールはこの内側（ボードの横方向・カラムの縦方向）で行う */
export const BoardFrame: FC<{ children: ReactNode }> = ({ children }) => (
  <div
    ref={attachBoardViewport}
    className='flex h-(--kanban-board-h) max-w-(--kanban-board-max-w) flex-col bg-bg print:h-auto print:max-w-none'
  >
    {children}
  </div>
);
