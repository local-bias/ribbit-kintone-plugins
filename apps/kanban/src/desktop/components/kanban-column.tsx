import { Badge, Button } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { AlertTriangle, Plus } from 'lucide-react';
import { type DragEvent, type FC, memo, type ReactNode, useMemo } from 'react';
import { getContrastTextColor, resolveSafeHexColor } from '@/lib/color';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';
import type { KanbanCard as KanbanCardType, KanbanColumnGroup } from '../hooks/use-kanban-layout';
import { dropTargetAtom } from '../public-state';
import { CardContextMenu } from './card-context-menu';
import { KanbanCard } from './kanban-card';

// ─── WIP 制限警告 ─────────────

const WipWarningBanner: FC<{ wipLimit: number }> = ({ wipLimit }) => (
  <div
    role='status'
    className='flex items-center gap-1.5 border-b border-warning-border bg-warning-wash px-3.5 py-1.5 text-2xs font-medium text-warning-fg'
  >
    <AlertTriangle className='size-3.5 shrink-0' strokeWidth={1.75} aria-hidden='true' />
    <span>{t('desktop.column.wipExceeded', String(wipLimit))}</span>
  </div>
);

// ─── フラットカラム (1階層) ─────────────

interface FlatColumnProps {
  status: string;
  statusLabel: string;
  color: string;
  cards: KanbanCardType[];
  statusOptions: ColumnOption[];
  /** カードをドラッグして移動できるか（読み取り専用フィールドでは false） */
  isCardMovable: boolean;
  /** コンテキストメニューからカラムを変更できるか */
  isStatusMovable: boolean;
  wipLimit: number;
  onCardClick?: (card: KanbanCardType) => void;
  onOpenRecord: (card: KanbanCardType) => void;
  onEditRecord: (card: KanbanCardType) => void;
  onDeleteRecord: (card: KanbanCardType) => void;
  onDuplicateRecord: (card: KanbanCardType) => void;
  onChangeStatus: (card: KanbanCardType, newStatus: string) => void;
  onAddCard?: (status: string, group?: string) => void;
  onDragStart?: (e: DragEvent, card: KanbanCardType) => void;
  onDragOver?: (e: DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: DragEvent) => void;
  onDragEnd?: () => void;
  onDrop?: (e: DragEvent, status: string, groupLabel: string) => void;
}

export const FlatColumn: FC<FlatColumnProps> = memo(
  ({
    status,
    statusLabel,
    color,
    cards,
    statusOptions,
    isCardMovable,
    isStatusMovable,
    wipLimit,
    onCardClick,
    onOpenRecord,
    onEditRecord,
    onDeleteRecord,
    onDuplicateRecord,
    onChangeStatus,
    onAddCard,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDragEnd,
    onDrop,
  }) => {
    const displayStatus = statusLabel || t('desktop.noStatus');
    const isWipExceeded = wipLimit > 0 && cards.length > wipLimit;
    const safeColor = resolveSafeHexColor(color);

    return (
      <section className='flex w-75 shrink-0 flex-col overflow-hidden rounded-control border border-hairline bg-surface-subtle shadow-elev-1'>
        <header className='flex items-center gap-2.5 border-b border-hairline bg-surface px-4 py-3'>
          <span
            aria-hidden='true'
            className={clsx('size-2.5 shrink-0 rounded-pill', !safeColor && 'bg-fg-subtle')}
            style={safeColor ? { backgroundColor: safeColor } : undefined}
          />
          <h3 className='m-0 min-w-0 flex-1 truncate text-sm font-semibold text-fg'>
            {displayStatus}
          </h3>
          <Badge tone={isWipExceeded ? 'warning' : 'neutral'}>{cards.length}</Badge>
        </header>
        {isWipExceeded && <WipWarningBanner wipLimit={wipLimit} />}
        <DroppableCardList
          status={status}
          group=''
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          {cards.map((card) => (
            <DraggableCard
              key={card.id}
              card={card}
              accentColor={safeColor}
              statusOptions={statusOptions}
              isCardMovable={isCardMovable}
              isStatusMovable={isStatusMovable}
              onCardClick={onCardClick}
              onOpenRecord={onOpenRecord}
              onEditRecord={onEditRecord}
              onDeleteRecord={onDeleteRecord}
              onDuplicateRecord={onDuplicateRecord}
              onChangeStatus={onChangeStatus}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))}
        </DroppableCardList>
        <div className='px-2.5 pb-2.5'>
          <Button
            variant='ghost'
            size='sm'
            fullWidth
            startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
            onClick={() => onAddCard?.(status)}
          >
            {t('desktop.toolbar.addCard')}
          </Button>
        </div>
      </section>
    );
  }
);

FlatColumn.displayName = 'FlatColumn';

// ─── グループカラム (2階層) ─────────────

interface GroupedColumnProps {
  group: KanbanColumnGroup;
  statusOptions: ColumnOption[];
  isCardMovable: boolean;
  isStatusMovable: boolean;
  wipLimit: number;
  onCardClick?: (card: KanbanCardType) => void;
  onOpenRecord: (card: KanbanCardType) => void;
  onEditRecord: (card: KanbanCardType) => void;
  onDeleteRecord: (card: KanbanCardType) => void;
  onDuplicateRecord: (card: KanbanCardType) => void;
  onChangeStatus: (card: KanbanCardType, newStatus: string) => void;
  onAddCard?: (status: string, group?: string) => void;
  onDragStart?: (e: DragEvent, card: KanbanCardType) => void;
  onDragOver?: (e: DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: DragEvent) => void;
  onDragEnd?: () => void;
  onDrop?: (e: DragEvent, status: string, groupLabel: string) => void;
}

export const GroupedColumn: FC<GroupedColumnProps> = memo(
  ({
    group,
    statusOptions,
    isCardMovable,
    isStatusMovable,
    wipLimit,
    onCardClick,
    onOpenRecord,
    onEditRecord,
    onDeleteRecord,
    onDuplicateRecord,
    onChangeStatus,
    onAddCard,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDragEnd,
    onDrop,
  }) => {
    const displayLabel = group.label || t('desktop.noStatus');
    const safeColor = resolveSafeHexColor(group.color);
    const headerTextColor = safeColor ? getContrastTextColor(safeColor) : undefined;

    return (
      <section className='flex shrink-0 flex-col overflow-hidden rounded-control border border-hairline bg-surface shadow-elev-1'>
        <header
          className={clsx(
            'flex items-center gap-2.5 px-4.5 py-3 text-sm font-semibold',
            !safeColor && 'bg-primary text-primary-fg'
          )}
          style={safeColor ? { backgroundColor: safeColor, color: headerTextColor } : undefined}
        >
          <span className='truncate'>{displayLabel}</span>
          <span className='inline-flex items-center rounded-pill bg-current/15 px-2.5 py-0.5 text-xs font-medium tabular-nums'>
            {group.totalCards}
          </span>
        </header>
        <div className='flex divide-x divide-hairline'>
          {group.subColumns.map((sub) => (
            <SubColumn
              key={sub.status}
              status={sub.status}
              statusLabel={sub.statusLabel}
              cards={sub.cards}
              groupKey={group.key}
              groupColor={safeColor}
              statusOptions={statusOptions}
              isCardMovable={isCardMovable}
              isStatusMovable={isStatusMovable}
              wipLimit={wipLimit}
              onCardClick={onCardClick}
              onOpenRecord={onOpenRecord}
              onEditRecord={onEditRecord}
              onDeleteRecord={onDeleteRecord}
              onDuplicateRecord={onDuplicateRecord}
              onChangeStatus={onChangeStatus}
              onAddCard={onAddCard}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDragEnd={onDragEnd}
              onDrop={onDrop}
            />
          ))}
        </div>
      </section>
    );
  }
);

GroupedColumn.displayName = 'GroupedColumn';

// ─── SubColumn（グループ内ステータス列） ─────────────

interface SubColumnProps {
  status: string;
  statusLabel: string;
  cards: KanbanCardType[];
  /** ドロップ先の識別に使うグループの内部キー */
  groupKey: string;
  groupColor?: string;
  statusOptions: ColumnOption[];
  isCardMovable: boolean;
  isStatusMovable: boolean;
  wipLimit: number;
  onCardClick?: (card: KanbanCardType) => void;
  onOpenRecord: (card: KanbanCardType) => void;
  onEditRecord: (card: KanbanCardType) => void;
  onDeleteRecord: (card: KanbanCardType) => void;
  onDuplicateRecord: (card: KanbanCardType) => void;
  onChangeStatus: (card: KanbanCardType, newStatus: string) => void;
  onAddCard?: (status: string, group?: string) => void;
  onDragStart?: (e: DragEvent, card: KanbanCardType) => void;
  onDragOver?: (e: DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: DragEvent) => void;
  onDragEnd?: () => void;
  onDrop?: (e: DragEvent, status: string, groupLabel: string) => void;
}

const SubColumn: FC<SubColumnProps> = memo(
  ({
    status,
    statusLabel,
    cards,
    groupKey,
    groupColor,
    statusOptions,
    isCardMovable,
    isStatusMovable,
    wipLimit,
    onCardClick,
    onOpenRecord,
    onEditRecord,
    onDeleteRecord,
    onDuplicateRecord,
    onChangeStatus,
    onAddCard,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDragEnd,
    onDrop,
  }) => {
    const isWipExceeded = wipLimit > 0 && cards.length > wipLimit;
    return (
      <div className='flex min-w-55 flex-1 flex-col bg-surface-subtle'>
        <div className='flex items-center justify-between gap-2 border-b border-hairline bg-bg-subtle px-3 py-2 text-xs font-semibold text-fg-muted'>
          <span className='truncate'>{statusLabel || t('desktop.noStatus')}</span>
          <Badge tone={isWipExceeded ? 'warning' : 'neutral'}>{cards.length}</Badge>
        </div>
        {isWipExceeded && <WipWarningBanner wipLimit={wipLimit} />}
        <DroppableCardList
          status={status}
          group={groupKey}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          {cards.map((card) => (
            <DraggableCard
              key={card.id}
              card={card}
              accentColor={groupColor}
              statusOptions={statusOptions}
              isCardMovable={isCardMovable}
              isStatusMovable={isStatusMovable}
              onCardClick={onCardClick}
              onOpenRecord={onOpenRecord}
              onEditRecord={onEditRecord}
              onDeleteRecord={onDeleteRecord}
              onDuplicateRecord={onDuplicateRecord}
              onChangeStatus={onChangeStatus}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          ))}
        </DroppableCardList>
        <div className='px-2.5 pb-2.5'>
          <Button
            variant='ghost'
            size='sm'
            fullWidth
            startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
            onClick={() => onAddCard?.(status, groupKey)}
          >
            {t('desktop.toolbar.addCard')}
          </Button>
        </div>
      </div>
    );
  }
);

SubColumn.displayName = 'SubColumn';

// ─── DraggableCard（ドラッグラッパ付きカード） ─────────────

interface DraggableCardProps {
  card: KanbanCardType;
  accentColor?: string;
  statusOptions: ColumnOption[];
  isCardMovable: boolean;
  isStatusMovable: boolean;
  onCardClick?: (card: KanbanCardType) => void;
  onOpenRecord: (card: KanbanCardType) => void;
  onEditRecord: (card: KanbanCardType) => void;
  onDeleteRecord: (card: KanbanCardType) => void;
  onDuplicateRecord: (card: KanbanCardType) => void;
  onChangeStatus: (card: KanbanCardType, newStatus: string) => void;
  onDragStart?: (e: DragEvent, card: KanbanCardType) => void;
  onDragEnd?: () => void;
}

const DraggableCard: FC<DraggableCardProps> = memo(
  ({
    card,
    accentColor,
    statusOptions,
    isCardMovable,
    isStatusMovable,
    onCardClick,
    onOpenRecord,
    onEditRecord,
    onDeleteRecord,
    onDuplicateRecord,
    onChangeStatus,
    onDragStart,
    onDragEnd,
  }) => {
    const handleDragStart = (e: DragEvent) => onDragStart?.(e, card);
    return (
      <CardContextMenu
        card={card}
        statusOptions={isStatusMovable ? statusOptions : EMPTY_STATUS_OPTIONS}
        onOpenRecord={onOpenRecord}
        onEditRecord={onEditRecord}
        onDeleteRecord={onDeleteRecord}
        onDuplicateRecord={onDuplicateRecord}
        onChangeStatus={onChangeStatus}
      >
        <div draggable={isCardMovable} onDragStart={handleDragStart} onDragEnd={onDragEnd}>
          <KanbanCard
            card={card}
            accentColor={accentColor}
            isCardMovable={isCardMovable}
            onClick={onCardClick}
          />
        </div>
      </CardContextMenu>
    );
  }
);

DraggableCard.displayName = 'DraggableCard';

const EMPTY_STATUS_OPTIONS: ColumnOption[] = [];

// ─── DroppableCardList（dropTarget atomを個別購読するカードリスト） ─────────────

interface DroppableCardListProps {
  status: string;
  group: string;
  onDragOver?: (e: DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent, status: string, groupLabel: string) => void;
  children: ReactNode;
}

const DroppableCardList: FC<DroppableCardListProps> = ({
  status,
  group,
  onDragOver,
  onDragLeave,
  onDrop,
  children,
}) => {
  // このリスト自身がドロップ対象かどうかのみ購読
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
    <div
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver?.(e, status, group);
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop?.(e, status, group)}
      className={clsx(
        'flex min-h-20 flex-1 flex-col gap-2 overflow-y-auto rounded-control border-2 border-dashed p-2.5 print:overflow-y-visible',
        'motion-safe:transition-[background-color,border-color] duration-150 ease-[var(--rb-ease)]',
        isDropTarget ? 'border-primary-border bg-primary-wash' : 'border-transparent'
      )}
    >
      {children}
    </div>
  );
};
