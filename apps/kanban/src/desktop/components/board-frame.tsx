import { ToastViewport } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, type ReactNode, useCallback } from 'react';
import { t } from '@/lib/i18n';
import { attachBoardViewport } from '../lib/board-viewport';
import { attachMaximizedBoard } from '../lib/maximize-board';
import { isMaximizedAtom, toggleMaximizedAtom } from '../public-state';

/**
 * ボード全体を画面内に収める枠。スクロールはこの内側（ボードの横方向・カラムの縦方向）で行う。
 * 全画面表示では最前面に出るため、通知も隠れないようこの中に置く。
 */
export const BoardFrame: FC<{ children: ReactNode }> = ({ children }) => {
  const isMaximized = useAtomValue(isMaximizedAtom);
  const toggleMaximized = useSetAtom(toggleMaximizedAtom);
  const attachMaximized = useCallback(
    (element: HTMLElement | null) =>
      element ? attachMaximizedBoard(element, toggleMaximized) : undefined,
    [toggleMaximized]
  );

  return (
    <div
      ref={isMaximized ? attachMaximized : attachBoardViewport}
      className={clsx(
        'flex flex-col bg-bg print:static print:h-auto print:w-auto print:max-w-none print:overflow-visible',
        isMaximized
          ? 'fixed inset-0 z-(--rb-z-drawer) m-0 size-full max-h-none max-w-none overflow-hidden border-0 p-0 text-fg-body'
          : 'h-(--kanban-board-h) max-w-(--kanban-board-max-w)'
      )}
    >
      {children}
      <ToastViewport closeLabel={t('desktop.close')} />
    </div>
  );
};
