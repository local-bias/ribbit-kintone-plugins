import { type FC, memo } from 'react';
import type { ColumnOption } from '@/lib/column-field';
import type { KanbanCard as KanbanCardType } from '../hooks/use-kanban-layout';
import { CardContextMenu } from './card-context-menu';
import type { KanbanActions } from './kanban-actions';
import { KanbanCard } from './kanban-card';

const EMPTY_STATUS_OPTIONS: ColumnOption[] = [];

interface DraggableCardProps {
  card: KanbanCardType;
  accentColor?: string;
  statusOptions: ColumnOption[];
  /** カードをドラッグして移動できるか（読み取り専用フィールドでは false） */
  isCardMovable: boolean;
  /** メニューからカラムを変更できるか */
  isStatusMovable: boolean;
  actions: KanbanActions;
}

export const DraggableCard: FC<DraggableCardProps> = memo(
  ({ card, accentColor, statusOptions, isCardMovable, isStatusMovable, actions }) => (
    <CardContextMenu
      card={card}
      statusOptions={isStatusMovable ? statusOptions : EMPTY_STATUS_OPTIONS}
      onOpenRecord={actions.openRecord}
      onEditRecord={actions.editRecord}
      onDeleteRecord={actions.deleteRecord}
      onDuplicateRecord={actions.duplicateRecord}
      onChangeStatus={actions.changeStatus}
    >
      <div
        draggable={isCardMovable}
        onDragStart={(event) => actions.dragStart(event, card)}
        onDragEnd={actions.dragEnd}
        className='shrink-0 print:break-inside-avoid'
      >
        <KanbanCard card={card} accentColor={accentColor} isCardMovable={isCardMovable} />
      </div>
    </CardContextMenu>
  )
);

DraggableCard.displayName = 'DraggableCard';
