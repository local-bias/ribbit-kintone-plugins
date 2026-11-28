import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import styled from '@emotion/styled';
import { useAtom, useSetAtom } from '@repo/jotai';
import type { VirtualItem } from '@tanstack/react-virtual';
import { type FC, type ReactNode, useCallback, useState } from 'react';
import { t } from '@/lib/i18n';
import {
  type FlatRow,
  type GanttGroup,
  type GanttTask,
  GROUP_HEADER_HEIGHT,
  TASK_ROW_HEIGHT,
} from '../hooks/use-gantt-layout';
import {
  addTaskDialogOpenAtom,
  addTaskInitialCategoryPathAtom,
  collapsedGroupsAtom,
} from '../public-state';
import { TaskContextMenu } from './task-context-menu';

const INDENT_PER_LEVEL = 16;

const GroupHeader = styled.div<{ depth: number; isParent: boolean }>`
  height: ${GROUP_HEADER_HEIGHT}px;
  display: flex;
  align-items: center;
  padding: 0 4px 0 ${({ depth }) => 8 + depth * INDENT_PER_LEVEL}px;
  background-color: ${({ isParent }) => (isParent ? '#eee' : '#f5f5f5')};
  border-bottom: 1px solid #e0e0e0;
  font-size: 12px;
  font-weight: 600;
  color: #555;
  cursor: pointer;
  user-select: none;
  gap: 4px;

  &:hover {
    background-color: ${({ isParent }) => (isParent ? '#e4e4e4' : '#eee')};
  }
`;

const CollapseIcon = styled.span<{ collapsed: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  font-size: 10px;
  color: #888;
  transition: transform 0.15s ease;
  transform: ${({ collapsed }) => (collapsed ? 'rotate(-90deg)' : 'rotate(0deg)')};
  flex-shrink: 0;
`;

const GroupLabelText = styled.span`
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  min-width: 0;
`;

const AddTaskButton = styled.button<{ isVisible: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #666;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  opacity: ${({ isVisible }) => (isVisible ? 1 : 0)};
  pointer-events: ${({ isVisible }) => (isVisible ? 'auto' : 'none')};
  transition:
    opacity 0.15s ease,
    background-color 0.15s ease;

  &:hover {
    background-color: rgba(0, 0, 0, 0.1);
    color: #333;
  }
`;

const TaskItem = styled.div<{ depth: number }>`
  height: ${TASK_ROW_HEIGHT}px;
  display: flex;
  align-items: center;
  padding: 0 8px 0 ${({ depth }) => 16 + depth * INDENT_PER_LEVEL}px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 12px;
  color: #333;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  cursor: grab;
  user-select: none;

  &:hover {
    background-color: rgba(66, 133, 244, 0.04);
  }

  &:active {
    cursor: grabbing;
  }
`;

const VirtualRow = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
`;

interface GanttSidebarProps {
  groups: GanttGroup[];
  flatRows: FlatRow[];
  virtualItems: VirtualItem[];
  totalSize: number;
  scrollMargin: number;
}

const SortableTaskItem: FC<{ task: GanttTask; depth: number; groupKey: string }> = ({
  task,
  depth,
  groupKey,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `sort-${groupKey}-${task.id}`,
    data: { type: 'SORT_TASK', task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : 1,
    position: isDragging ? ('relative' as const) : undefined,
  };

  return (
    <TaskContextMenu task={task}>
      <TaskItem
        ref={setNodeRef}
        style={style}
        depth={depth}
        {...attributes}
        {...listeners}
        title={task.title}
      >
        {task.title}
      </TaskItem>
    </TaskContextMenu>
  );
};

const DroppableGroup: FC<{ group: GanttGroup; children: ReactNode }> = ({ group, children }) => {
  const { setNodeRef } = useDroppable({
    id: `group-${group.key}`,
    data: { type: 'GROUP', group },
    disabled: group.isParent,
  });
  return <div ref={setNodeRef}>{children}</div>;
};

/** タスク数をカウント（親グループの場合は再帰的にカウント） */
function countGroupTasks(group: GanttGroup, allGroups: GanttGroup[]): number {
  if (!group.isParent) {
    return group.tasks.length;
  }
  let count = 0;
  let foundSelf = false;
  for (const g of allGroups) {
    if (g.key === group.key) {
      foundSelf = true;
      continue;
    }
    if (foundSelf) {
      if (g.depth <= group.depth) {
        break;
      }
      if (!g.isParent) {
        count += g.tasks.length;
      }
    }
  }
  return count;
}

/**
 * 仮想スクロール内で、あるグループに属する連続したタスク行のvirtualItemsを収集し、
 * SortableContext を構成するためのヘルパー。
 * グループヘッダーの次の行から走査し、グループ全体のタスクIDを返す。
 */
function collectGroupTaskIds(flatRows: FlatRow[], groupKey: string): string[] {
  const ids: string[] = [];
  let inGroup = false;
  for (const row of flatRows) {
    if (row.type === 'group-header' && row.group.key === groupKey) {
      inGroup = true;
      continue;
    }
    if (inGroup) {
      if (row.type === 'task' && row.group.key === groupKey) {
        ids.push(`sort-${row.group.key}-${row.task.id}`);
      } else {
        break;
      }
    }
  }
  return ids;
}

export const GanttSidebar: FC<GanttSidebarProps> = ({
  groups,
  flatRows,
  virtualItems,
  totalSize,
  scrollMargin,
}) => {
  const [collapsedGroups, setCollapsedGroups] = useAtom(collapsedGroupsAtom);
  const setAddTaskDialogOpen = useSetAtom(addTaskDialogOpenAtom);
  const setInitialCategoryPath = useSetAtom(addTaskInitialCategoryPathAtom);
  const [hoveredGroupKey, setHoveredGroupKey] = useState<string | null>(null);

  const toggleCollapse = useCallback(
    (key: string) => {
      setCollapsedGroups((prev: Set<string>) => {
        const next = new Set(prev);
        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      });
    },
    [setCollapsedGroups]
  );

  const handleAddTask = useCallback(
    (group: GanttGroup, e: React.MouseEvent) => {
      e.stopPropagation();
      setInitialCategoryPath(group.categoryPath);
      setAddTaskDialogOpen(true);
    },
    [setInitialCategoryPath, setAddTaskDialogOpen]
  );

  return (
    <div style={{ height: totalSize, position: 'relative' }}>
      {virtualItems.map((virtualItem) => {
        const row = flatRows[virtualItem.index];
        if (!row) {
          return null;
        }
        const offsetTop = virtualItem.start - scrollMargin;

        if (row.type === 'group-header') {
          const group = row.group;
          const isCollapsed = collapsedGroups.has(group.key);
          const taskCount = countGroupTasks(group, groups);
          const isHovered = hoveredGroupKey === group.key;

          return (
            <VirtualRow
              key={`gh-${group.key}`}
              style={{
                height: virtualItem.size,
                transform: `translateY(${offsetTop}px)`,
              }}
            >
              <DroppableGroup group={group}>
                <GroupHeader
                  depth={group.depth}
                  isParent={group.isParent}
                  title={group.label}
                  onClick={() => toggleCollapse(group.key)}
                  onMouseEnter={() => setHoveredGroupKey(group.key)}
                  onMouseLeave={() => setHoveredGroupKey(null)}
                >
                  <CollapseIcon collapsed={isCollapsed}>▼</CollapseIcon>
                  <GroupLabelText>
                    {group.label}（{taskCount}）
                  </GroupLabelText>
                  <AddTaskButton
                    isVisible={isHovered}
                    title={t('desktop.sidebar.addTaskToGroup')}
                    onClick={(e) => handleAddTask(group, e)}
                  >
                    ＋
                  </AddTaskButton>
                </GroupHeader>
              </DroppableGroup>
            </VirtualRow>
          );
        }

        // task row
        const task = row.task;
        const group = row.group;

        // SortableContext用にこのグループに属するタスクIDを収集
        const taskIds = collectGroupTaskIds(flatRows, group.key);

        return (
          <VirtualRow
            key={`t-${group.key}-${task.id}`}
            style={{
              height: virtualItem.size,
              transform: `translateY(${offsetTop}px)`,
            }}
          >
            <SortableContext
              id={`${group.key}-${task.id}`}
              items={taskIds}
              strategy={verticalListSortingStrategy}
            >
              <SortableTaskItem task={task} depth={group.depth} groupKey={group.key} />
            </SortableContext>
          </VirtualRow>
        );
      })}
    </div>
  );
};
