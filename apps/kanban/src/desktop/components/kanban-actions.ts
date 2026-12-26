import type { DragEvent } from 'react';
import type { KanbanCard } from '../hooks/use-kanban-layout';

/** カードとカラムから呼び出すボードの操作 */
export interface KanbanActions {
  openRecord: (card: KanbanCard) => void;
  editRecord: (card: KanbanCard) => void;
  deleteRecord: (card: KanbanCard) => void;
  duplicateRecord: (card: KanbanCard) => void;
  changeStatus: (card: KanbanCard, newStatus: string) => void;
  addCard: (status?: string, group?: string) => void;
  toggleLane: (laneKey: string) => void;
  dragStart: (event: DragEvent, card: KanbanCard) => void;
  dragOver: (event: DragEvent, status: string, group: string) => void;
  dragLeave: (event: DragEvent) => void;
  dragEnd: () => void;
  drop: (event: DragEvent, status: string, group: string) => void;
}
