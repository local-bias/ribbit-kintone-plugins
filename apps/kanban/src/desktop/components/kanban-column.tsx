import styled from '@emotion/styled';
import { useAtomValue } from '@repo/jotai';
import { selectAtom } from '@repo/jotai/utils';
import { type FC, memo, useMemo } from 'react';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';
import type { KanbanCard as KanbanCardType, KanbanColumnGroup } from '../hooks/use-kanban-layout';
import { dropTargetAtom } from '../public-state';
import { CardContextMenu } from './card-context-menu';
import { KanbanCard } from './kanban-card';

// ─── 共通スタイル ─────────────

const CardList = styled.div<{ isDropTarget?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  overflow-y: auto;
  flex: 1;
  min-height: 80px;
  border-radius: 8px;
  border: 2px dashed transparent;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  /* スクロール領域は印刷時に見切れるため、全カードが印刷範囲に収まるようにする */
  @media print {
    overflow-y: visible;
  }

  ${({ isDropTarget }) =>
    isDropTarget &&
    `
    background: #eff6ff;
    border-color: #93c5fd;
    box-shadow: inset 0 0 0 1px rgba(59, 130, 246, 0.08);
  `}
`;

const AddButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 8px;
  margin: 0 10px 10px;
  border: 1px dashed #d1d5db;
  border-radius: 8px;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  &:hover {
    background: #eff6ff;
    border-color: #93c5fd;
    color: #3b82f6;
  }
`;

const WipWarning = styled.div`
  font-size: 11px;
  color: #ea580c;
  padding: 4px 16px;
  background: #fff7ed;
  font-weight: 500;
  border-bottom: 1px solid #fed7aa;
`;

// ─── フラットカラム (1階層) ─────────────

const FlatWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 300px;
  flex-shrink: 0;
  background: #f8f9fb;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
`;

const FlatHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
`;

const StatusDot = styled.div<{ dotColor: string }>`
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: ${({ dotColor }) => dotColor};
  flex-shrink: 0;
`;

const StatusLabel = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const CountBadge = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
  background: #f1f5f9;
  padding: 2px 8px;
  border-radius: 10px;
  flex-shrink: 0;
`;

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
  onDragStart?: (e: React.DragEvent, card: KanbanCardType) => void;
  onDragOver?: (e: React.DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onDrop?: (e: React.DragEvent, status: string, groupLabel: string) => void;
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

    return (
      <FlatWrapper>
        <FlatHeader>
          <StatusDot dotColor={color} />
          <StatusLabel>{displayStatus}</StatusLabel>
          <CountBadge>{cards.length}</CountBadge>
        </FlatHeader>
        {isWipExceeded && (
          <WipWarning>{t('desktop.column.wipExceeded', String(wipLimit))}</WipWarning>
        )}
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
              accentColor={color}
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
        <AddButton onClick={() => onAddCard?.(status)}>+ {t('desktop.toolbar.addCard')}</AddButton>
      </FlatWrapper>
    );
  }
);

FlatColumn.displayName = 'FlatColumn';

// ─── グループカラム (2階層) ─────────────

const GroupWrapper = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
`;

const GroupHeader = styled.div<{ headerColor: string }>`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  background: ${({ headerColor }) => headerColor};
  color: ${({ headerColor }) => getContrastColor(headerColor)};
  font-size: 14px;
  font-weight: 600;
`;

const GroupCountBadge = styled.span<{ headerColor: string }>`
  font-size: 12px;
  font-weight: 500;
  background: rgba(255, 255, 255, 0.22);
  padding: 2px 10px;
  border-radius: 10px;
  color: ${({ headerColor }) => getContrastColor(headerColor)};
`;

const SubColumnsRow = styled.div`
  display: flex;
`;

const SubColumnDiv = styled.div`
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #f1f5f9;
  background: #f8f9fb;
  &:last-child {
    border-right: none;
  }
`;

const SubColumnHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  background: #f1f5f9;
  border-bottom: 1px solid #e2e8f0;
`;

const SubCountBadge = styled.span`
  font-size: 11px;
  font-weight: 500;
  color: #94a3b8;
  background: #e2e8f0;
  padding: 1px 6px;
  border-radius: 8px;
`;

/** ヘッダー色に対するコントラスト文字色 */
function getContrastColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 150 ? '#1e293b' : '#ffffff';
}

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
  onDragStart?: (e: React.DragEvent, card: KanbanCardType) => void;
  onDragOver?: (e: React.DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onDrop?: (e: React.DragEvent, status: string, groupLabel: string) => void;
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

    return (
      <GroupWrapper>
        <GroupHeader headerColor={group.color}>
          {displayLabel}
          <GroupCountBadge headerColor={group.color}>{group.totalCards}</GroupCountBadge>
        </GroupHeader>
        <SubColumnsRow>
          {group.subColumns.map((sub) => (
            <SubColumn
              key={sub.status}
              status={sub.status}
              statusLabel={sub.statusLabel}
              cards={sub.cards}
              groupKey={group.key}
              groupColor={group.color}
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
        </SubColumnsRow>
      </GroupWrapper>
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
  groupColor: string;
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
  onDragStart?: (e: React.DragEvent, card: KanbanCardType) => void;
  onDragOver?: (e: React.DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onDrop?: (e: React.DragEvent, status: string, groupLabel: string) => void;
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
      <SubColumnDiv>
        <SubColumnHeader>
          {statusLabel || t('desktop.noStatus')}
          <SubCountBadge>{cards.length}</SubCountBadge>
        </SubColumnHeader>
        {isWipExceeded && (
          <WipWarning>{t('desktop.column.wipExceeded', String(wipLimit))}</WipWarning>
        )}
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
        <AddButton onClick={() => onAddCard?.(status, groupKey)}>
          + {t('desktop.toolbar.addCard')}
        </AddButton>
      </SubColumnDiv>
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
  onDragStart?: (e: React.DragEvent, card: KanbanCardType) => void;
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
    const handleDragStart = (e: React.DragEvent) => onDragStart?.(e, card);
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
          <KanbanCard card={card} accentColor={accentColor} onClick={onCardClick} />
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
  onDragOver?: (e: React.DragEvent, status: string, group: string) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent, status: string, groupLabel: string) => void;
  children: React.ReactNode;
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
    () => selectAtom(dropTargetAtom, (t) => !!t && t.status === status && t.group === group),
    [status, group]
  );
  const isDropTarget = useAtomValue(isDropTargetAtom);

  return (
    <CardList
      isDropTarget={isDropTarget}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver?.(e, status, group);
      }}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop?.(e, status, group)}
    >
      {children}
    </CardList>
  );
};
