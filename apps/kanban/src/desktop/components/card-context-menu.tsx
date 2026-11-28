import {
  PopoverContextMenuContent,
  PopoverContextMenuDestructiveItem,
  PopoverContextMenuIconWrapper,
  PopoverContextMenuItem,
  PopoverContextMenuRoot,
  PopoverContextMenuSeparator,
  PopoverContextMenuSub,
  PopoverContextMenuSubContent,
  PopoverContextMenuSubTrigger,
  PopoverContextMenuSubTriggerArrow,
  PopoverContextMenuTrigger,
} from '@repo/ui';
import { type FC, memo, type ReactElement, useCallback } from 'react';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';
import type { KanbanCard } from '../hooks/use-kanban-layout';

interface CardContextMenuProps {
  card: KanbanCard;
  statusOptions: ColumnOption[];
  onOpenRecord: (card: KanbanCard) => void;
  onEditRecord: (card: KanbanCard) => void;
  onDeleteRecord: (card: KanbanCard) => void;
  onDuplicateRecord: (card: KanbanCard) => void;
  onChangeStatus: (card: KanbanCard, newStatus: string) => void;
  /** 右クリックでメニューを開く要素。この要素に直接イベントを付けるため、要素を1つだけ渡す */
  children: ReactElement;
}

/**
 * カードの右クリックメニュー。
 * Shadow Root の中で使うため、Radix ではなく最上位レイヤー（popover）に描画するメニューを使う。
 */
export const CardContextMenu: FC<CardContextMenuProps> = memo(
  ({
    card,
    statusOptions,
    onOpenRecord,
    onEditRecord,
    onDeleteRecord,
    onDuplicateRecord,
    onChangeStatus,
    children,
  }) => {
    const availableStatuses = statusOptions.filter((option) => option.key !== card.status);

    const handleOpenRecord = useCallback(() => {
      onOpenRecord(card);
    }, [card, onOpenRecord]);

    const handleEditRecord = useCallback(() => {
      onEditRecord(card);
    }, [card, onEditRecord]);

    const handleDuplicateRecord = useCallback(() => {
      onDuplicateRecord(card);
    }, [card, onDuplicateRecord]);

    const handleDeleteRecord = useCallback(() => {
      onDeleteRecord(card);
    }, [card, onDeleteRecord]);

    return (
      <PopoverContextMenuRoot>
        <PopoverContextMenuTrigger asChild>{children}</PopoverContextMenuTrigger>
        <PopoverContextMenuContent>
          <PopoverContextMenuItem onSelect={handleOpenRecord}>
            <PopoverContextMenuIconWrapper>📄</PopoverContextMenuIconWrapper>
            {t('desktop.contextMenu.openRecord')}
          </PopoverContextMenuItem>
          <PopoverContextMenuItem onSelect={handleEditRecord}>
            <PopoverContextMenuIconWrapper>✏️</PopoverContextMenuIconWrapper>
            {t('desktop.contextMenu.editRecord')}
          </PopoverContextMenuItem>
          <PopoverContextMenuSeparator />
          <PopoverContextMenuItem onSelect={handleDuplicateRecord}>
            <PopoverContextMenuIconWrapper>📋</PopoverContextMenuIconWrapper>
            {t('desktop.contextMenu.duplicateRecord')}
          </PopoverContextMenuItem>
          {availableStatuses.length > 0 && (
            <PopoverContextMenuSub>
              <PopoverContextMenuSubTrigger>
                <PopoverContextMenuIconWrapper>🔄</PopoverContextMenuIconWrapper>
                {t('desktop.contextMenu.changeStatus')}
                <PopoverContextMenuSubTriggerArrow>▶</PopoverContextMenuSubTriggerArrow>
              </PopoverContextMenuSubTrigger>
              <PopoverContextMenuSubContent sideOffset={2} alignOffset={-5}>
                {availableStatuses.map((option) => (
                  <PopoverContextMenuItem
                    key={option.key}
                    onSelect={() => onChangeStatus(card, option.key)}
                  >
                    {option.label || t('desktop.noStatus')}
                  </PopoverContextMenuItem>
                ))}
              </PopoverContextMenuSubContent>
            </PopoverContextMenuSub>
          )}
          <PopoverContextMenuSeparator />
          <PopoverContextMenuDestructiveItem onSelect={handleDeleteRecord}>
            <PopoverContextMenuIconWrapper>🗑️</PopoverContextMenuIconWrapper>
            {t('desktop.contextMenu.deleteRecord')}
          </PopoverContextMenuDestructiveItem>
        </PopoverContextMenuContent>
      </PopoverContextMenuRoot>
    );
  }
);

CardContextMenu.displayName = 'CardContextMenu';
