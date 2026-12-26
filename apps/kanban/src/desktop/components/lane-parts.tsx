import { Badge, Button, IconButton } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { AlertTriangle, ChevronsLeftRight, ChevronsRightLeft, Plus } from 'lucide-react';
import { type FC, type MouseEvent, type ReactNode, useMemo } from 'react';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';
import type { KanbanCard } from '../hooks/use-kanban-layout';
import { dropTargetAtom } from '../public-state';
import { DraggableCard } from './draggable-card';
import type { KanbanActions } from './kanban-actions';

export const isWipExceeded = (count: number, wipLimit: number): boolean =>
  wipLimit > 0 && count > wipLimit;

interface LaneCountProps {
  count: number;
  wipLimit: number;
  /** 幅の狭い折りたたみ時に、上限を省いて件数だけを出す（超過の色は残す） */
  isCompact?: boolean;
}

/** カード件数。WIP 制限があるときは上限も並べ、超える前から余裕が分かるようにする */
export const LaneCount: FC<LaneCountProps> = ({ count, wipLimit, isCompact = false }) => (
  <Badge tone={isWipExceeded(count, wipLimit) ? 'warning' : 'neutral'}>
    {wipLimit > 0 && !isCompact ? `${count} / ${wipLimit}` : count}
  </Badge>
);

interface LaneToggleProps {
  label: string;
  isCollapsed: boolean;
  onToggle: () => void;
}

export const LaneToggle: FC<LaneToggleProps> = ({ label, isCollapsed, onToggle }) => {
  const Icon = isCollapsed ? ChevronsLeftRight : ChevronsRightLeft;
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    onToggle();
    // 幅が大きく変わって操作したカラムが画面外へ出ることがあるため、見える位置に留める
    requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  };
  return (
    <IconButton
      size='sm'
      aria-expanded={!isCollapsed}
      aria-label={t(isCollapsed ? 'desktop.column.expand' : 'desktop.column.collapse', label)}
      onClick={handleClick}
    >
      <Icon className='size-4' strokeWidth={1.75} aria-hidden='true' />
    </IconButton>
  );
};

interface LaneDropZoneProps {
  status: string;
  group: string;
  label: string;
  actions: KanbanActions;
  className: string;
  children: ReactNode;
}

/** ドロップを受け付けるカラム。狙いやすいよう、見出しや余白も含めた全体を対象にする */
export const LaneDropZone: FC<LaneDropZoneProps> = ({
  status,
  group,
  label,
  actions,
  className,
  children,
}) => {
  // このカラム自身がドロップ対象かどうかのみ購読
  const isDropTargetAtom = useMemo(
    () =>
      selectAtom(
        dropTargetAtom,
        (target) => !!target && target.status === status && target.group === group
      ),
    [status, group]
  );
  const isDropTarget = useAtomValue(isDropTargetAtom);

  return (
    <section
      aria-label={label}
      onDragOver={(event) => actions.dragOver(event, status, group)}
      onDragLeave={actions.dragLeave}
      onDrop={(event) => actions.drop(event, status, group)}
      className={clsx(
        className,
        'motion-safe:transition-[background-color] duration-150 ease-[var(--rb-ease)]',
        isDropTarget
          ? 'bg-primary-wash outline-2 -outline-offset-2 outline-primary'
          : 'bg-surface-subtle'
      )}
    >
      {children}
    </section>
  );
};

interface LaneBodyProps {
  cards: KanbanCard[];
  accentColor?: string;
  statusOptions: ColumnOption[];
  isCardMovable: boolean;
  isStatusMovable: boolean;
  wipLimit: number;
  actions: KanbanActions;
  onAddCard: () => void;
}

/** カラムの中身（WIP 超過の警告・カード一覧・追加ボタン）。スクロールするのはカード一覧だけ */
export const LaneBody: FC<LaneBodyProps> = ({
  cards,
  accentColor,
  statusOptions,
  isCardMovable,
  isStatusMovable,
  wipLimit,
  actions,
  onAddCard,
}) => (
  <>
    {isWipExceeded(cards.length, wipLimit) && (
      <div
        role='status'
        className='flex shrink-0 items-center gap-1.5 border-b border-warning-border bg-warning-wash px-3.5 py-1.5 text-2xs font-medium text-warning-fg'
      >
        <AlertTriangle className='size-3.5 shrink-0' strokeWidth={1.75} aria-hidden='true' />
        <span>{t('desktop.column.wipExceeded', String(wipLimit))}</span>
      </div>
    )}
    <div
      data-lane-list
      className='flex min-h-0 flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto p-2.5 [scrollbar-width:thin] print:overflow-visible'
    >
      {cards.map((card) => (
        <DraggableCard
          key={card.id}
          card={card}
          accentColor={accentColor}
          statusOptions={statusOptions}
          isCardMovable={isCardMovable}
          isStatusMovable={isStatusMovable}
          actions={actions}
        />
      ))}
    </div>
    <div className='shrink-0 border-t border-hairline px-2.5 py-1.5 print:hidden'>
      <Button
        variant='ghost'
        size='sm'
        fullWidth
        startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
        onClick={onAddCard}
      >
        {t('desktop.toolbar.addCard')}
      </Button>
    </div>
  </>
);
