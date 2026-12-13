import { ContextMenu } from '@repo/design-system';
import { ArrowRightLeft, Copy, ExternalLink, Pencil, Trash2 } from 'lucide-react';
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
 * カードの右クリックメニュー（`@repo/design-system` Top Layer ContextMenu）。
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
      <ContextMenu.Root>
        <ContextMenu.Trigger>{children}</ContextMenu.Trigger>
        <ContextMenu.Content aria-label={t('desktop.card.contextMenuLabel')}>
          <ContextMenu.Item
            icon={<ExternalLink className='size-4' strokeWidth={1.75} />}
            onSelect={handleOpenRecord}
          >
            {t('desktop.contextMenu.openRecord')}
          </ContextMenu.Item>
          <ContextMenu.Item
            icon={<Pencil className='size-4' strokeWidth={1.75} />}
            onSelect={handleEditRecord}
          >
            {t('desktop.contextMenu.editRecord')}
          </ContextMenu.Item>
          <ContextMenu.Separator />
          <ContextMenu.Item
            icon={<Copy className='size-4' strokeWidth={1.75} />}
            onSelect={handleDuplicateRecord}
          >
            {t('desktop.contextMenu.duplicateRecord')}
          </ContextMenu.Item>
          {availableStatuses.length > 0 && (
            <ContextMenu.Sub>
              <ContextMenu.SubTrigger
                icon={<ArrowRightLeft className='size-4' strokeWidth={1.75} />}
              >
                {t('desktop.contextMenu.changeStatus')}
              </ContextMenu.SubTrigger>
              <ContextMenu.SubContent>
                {availableStatuses.map((option) => (
                  <ContextMenu.Item
                    key={option.key}
                    onSelect={() => onChangeStatus(card, option.key)}
                  >
                    {option.label || t('desktop.noStatus')}
                  </ContextMenu.Item>
                ))}
              </ContextMenu.SubContent>
            </ContextMenu.Sub>
          )}
          <ContextMenu.Separator />
          <ContextMenu.Item
            tone='destructive'
            icon={<Trash2 className='size-4' strokeWidth={1.75} />}
            onSelect={handleDeleteRecord}
          >
            {t('desktop.contextMenu.deleteRecord')}
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
    );
  }
);

CardContextMenu.displayName = 'CardContextMenu';
