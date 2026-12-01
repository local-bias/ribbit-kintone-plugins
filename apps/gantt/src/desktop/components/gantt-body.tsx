import { useDroppable } from '@dnd-kit/core';
import styled from '@emotion/styled';
import type { VirtualItem } from '@tanstack/react-virtual';
import { type FC, Fragment } from 'react';
import { ganttDesktopEdition } from '#edition-desktop';
import type { DependencyArrow } from '@/edition/contract';
import {
  type DateColumn,
  type FlatRow,
  type GanttGroup,
  GROUP_HEADER_HEIGHT,
  TASK_ROW_HEIGHT,
} from '../hooks/use-gantt-layout';
import { GanttBar } from './gantt-bar';

const BodyContainer = styled.div`
  position: relative;
  width: 100%;
`;

const GroupHeaderRow = styled.div<{ isParent: boolean }>`
  height: ${GROUP_HEADER_HEIGHT}px;
  display: flex;
  align-items: center;
  background-color: ${({ isParent }) => (isParent ? '#eee' : '#f5f5f5')};
  border-bottom: 1px solid #e0e0e0;
  position: relative;
`;

const TaskRow = styled.div<{ isOver?: boolean }>`
  height: ${TASK_ROW_HEIGHT}px;
  position: relative;
  border-bottom: 1px solid #f0f0f0;
  background-color: ${({ isOver }) => (isOver ? 'rgba(66, 133, 244, 0.08)' : 'transparent')};

  &:hover {
    background-color: ${({ isOver }) =>
      isOver ? 'rgba(66, 133, 244, 0.12)' : 'rgba(66, 133, 244, 0.04)'};
  }
`;

const GridLine = styled.div<{ left: number; isWeekend: boolean }>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${({ left }) => left}px;
  width: 1px;
  background-color: ${({ isWeekend }) => (isWeekend ? '#f0f0f0' : '#f5f5f5')};
  pointer-events: none;
`;

const TodayLine = styled.div<{ left: number }>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${({ left }) => left}px;
  width: 2px;
  background-color: #ea4335;
  z-index: 5;
  pointer-events: none;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: -3px;
    width: 8px;
    height: 8px;
    background-color: #ea4335;
    border-radius: 50%;
  }
`;

const WeekendBg = styled.div<{ left: number; width: number }>`
  position: absolute;
  top: 0;
  bottom: 0;
  left: ${({ left }) => left}px;
  width: ${({ width }) => width}px;
  background-color: rgba(0, 0, 0, 0.02);
  pointer-events: none;
`;

const VirtualRow = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
`;

interface GanttBodyProps {
  flatRows: FlatRow[];
  virtualItems: VirtualItem[];
  totalSize: number;
  scrollMargin: number;
  dateToX: (date: Date) => number;
  todayX: number;
  columnWidth: number;
  columns: DateColumn[];
  colorMap: Map<string, string>;
  dependencyArrows: DependencyArrow[];
  hoveredTaskId: string | null;
  totalWidth: number;
}

/** グループヘッダー行のドロップターゲット */
const DroppableGroupHeaderRow: FC<{
  group: GanttGroup;
  children: React.ReactNode;
}> = ({ group, children }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `timeline-group-header-${group.key}`,
    data: { type: 'GROUP', group },
    disabled: group.isParent,
  });

  return (
    <div
      ref={setNodeRef}
      style={
        isOver && !group.isParent ? { backgroundColor: 'rgba(66, 133, 244, 0.04)' } : undefined
      }
    >
      {children}
    </div>
  );
};

/** タスク行のドロップターゲット */
const DroppableTaskRow: FC<{
  group: GanttGroup;
  taskId: string;
  groupKey: string;
  children: React.ReactNode;
}> = ({ group, taskId, groupKey, children }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `timeline-task-${groupKey}-${taskId}`,
    data: { type: 'TASK_ROW', groupKey: group.key, group },
    disabled: group.isParent,
  });

  return (
    <TaskRow ref={setNodeRef} isOver={isOver}>
      {children}
    </TaskRow>
  );
};

export const GanttBody: FC<GanttBodyProps> = ({
  flatRows,
  virtualItems,
  totalSize,
  scrollMargin,
  dateToX,
  todayX,
  columnWidth,
  columns,
  colorMap,
  dependencyArrows,
  hoveredTaskId,
  totalWidth,
}) => {
  return (
    <BodyContainer style={{ height: totalSize }}>
      {/* グリッド線と週末背景 */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: 'none',
        }}
      >
        {columns.map((col, i) => (
          <Fragment key={col.date.toISOString()}>
            <GridLine left={i * columnWidth} isWeekend={col.isWeekend} />
            {col.isWeekend && <WeekendBg left={i * columnWidth} width={columnWidth} />}
          </Fragment>
        ))}
        {todayX > 0 && <TodayLine left={todayX} />}
      </div>

      {/* 仮想スクロール行 */}
      {virtualItems.map((virtualItem) => {
        const row = flatRows[virtualItem.index];
        if (!row) {
          return null;
        }
        const offsetTop = virtualItem.start - scrollMargin;

        if (row.type === 'group-header') {
          return (
            <VirtualRow
              key={`gh-${row.group.key}`}
              style={{
                height: virtualItem.size,
                transform: `translateY(${offsetTop}px)`,
              }}
            >
              <DroppableGroupHeaderRow group={row.group}>
                <GroupHeaderRow isParent={row.group.isParent}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#555',
                      zIndex: 2,
                    }}
                  >
                    {row.group.label}
                  </div>
                </GroupHeaderRow>
              </DroppableGroupHeaderRow>
            </VirtualRow>
          );
        }

        // task row
        const task = row.task;
        const barLeft = dateToX(task.startDate);
        const barRight = dateToX(task.endDate);
        const barWidth = Math.max(barRight - barLeft, 4);

        return (
          <VirtualRow
            key={`t-${row.group.key}-${task.id}`}
            style={{
              height: virtualItem.size,
              transform: `translateY(${offsetTop}px)`,
            }}
          >
            <DroppableTaskRow group={row.group} taskId={task.id} groupKey={row.group.key}>
              <GanttBar task={task} left={barLeft} width={barWidth} colorMap={colorMap} />
            </DroppableTaskRow>
          </VirtualRow>
        );
      })}

      <ganttDesktopEdition.DependencyArrowLayer
        arrows={dependencyArrows}
        hoveredTaskId={hoveredTaskId}
        totalHeight={totalSize}
        totalWidth={totalWidth}
      />
    </BodyContainer>
  );
};
