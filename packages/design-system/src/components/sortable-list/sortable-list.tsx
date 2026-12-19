import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import type { SpaceSize } from '../layout';

export interface SortableItemBase {
  id: string;
}

export interface SortableRenderItemParams<T extends SortableItemBase> {
  item: T;
  index: number;
  isDragging: boolean;
  /** キーボード・ポインタ両対応のドラッグハンドルボタン */
  dragHandle: ReactNode;
}

export interface SortableListProps<T extends SortableItemBase> {
  items: readonly T[];
  onReorder: (nextItems: T[]) => void;
  dragHandleLabel?: string;
  gap?: SpaceSize;
  renderItem: (params: SortableRenderItemParams<T>) => ReactNode;
}

const GAP_CLASS: Record<SpaceSize, string> = {
  none: 'gap-0',
  xs: 'gap-1.5',
  sm: 'gap-2.5',
  md: 'gap-4',
  lg: 'gap-6',
  xl: 'gap-8',
};

function SortableListRow<T extends SortableItemBase>({
  item,
  index,
  dragHandleLabel,
  renderItem,
}: {
  item: T;
  index: number;
  dragHandleLabel: string;
  renderItem: (params: SortableRenderItemParams<T>) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const dragHandle = (
    <button
      type='button'
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={dragHandleLabel}
      className={cn(
        'inline-flex shrink-0 touch-none items-center justify-center rounded-control border-0 bg-transparent p-1.5 text-fg-subtle outline-none',
        'transition-colors hover:bg-surface-hover hover:text-fg-muted focus-visible:shadow-focus',
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      )}
    >
      <GripVertical className='size-4.5' strokeWidth={1.75} aria-hidden='true' />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(isDragging && 'relative z-20 rounded-surface bg-surface shadow-elev-3')}
    >
      {renderItem({ item, index, isDragging, dragHandle })}
    </div>
  );
}

/**
 * 垂直ドラッグ並べ替えリスト（`@dnd-kit` 内包・Shadow Root 対応・キーボード操作対応・Jotai 非依存）。
 */
export function SortableList<T extends SortableItemBase>({
  items,
  onReorder,
  dragHandleLabel = 'ドラッグして並べ替え',
  gap = 'sm',
  renderItem,
}: SortableListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    onReorder(arrayMove([...items], oldIndex, newIndex));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <div className={cn('flex flex-col', GAP_CLASS[gap])}>
          {items.map((item, index) => (
            <SortableListRow
              key={item.id}
              item={item}
              index={index}
              dragHandleLabel={dragHandleLabel}
              renderItem={renderItem}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
