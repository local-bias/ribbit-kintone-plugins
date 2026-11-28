import styled from '@emotion/styled';
import { useAtomValue } from '@repo/jotai';
import { EmptyState } from '@repo/ui';
import { type FC, useDeferredValue } from 'react';
import { t } from '@/lib/i18n';
import { currentConditionAtom, ganttRecordsAtom, isNoRecordsAtom } from '../public-state';
import { AddTaskDialog } from './add-task-dialog';
import { EditRecordDialog } from './edit-record-dialog';
import { GanttChart } from './gantt-chart';
import { GanttToolbar } from './gantt-toolbar';
import { SkeletonLoader } from './skeleton-loader';

const Container = styled.div`
  /* ToolbarContainer: padding(8*2) + line-height(20) + border(1) = 37px */
  --gantt-toolbar-height: 47px;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 400px;
  background-color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 13px;
  color: #333;
`;

function GanttContent() {
  const primitiveRecords = useAtomValue(ganttRecordsAtom);
  const records = useDeferredValue(primitiveRecords);
  const noRecords = useAtomValue(isNoRecordsAtom);

  if (noRecords) {
    return <EmptyState message={t('desktop.noRecords')} />;
  }
  if (records.length === 0) {
    return <SkeletonLoader />;
  }
  return <GanttChart />;
}

export const GanttContainer: FC = () => {
  const condition = useAtomValue(currentConditionAtom);

  if (!condition) {
    return null;
  }

  return (
    <Container className='🐸'>
      <GanttToolbar />
      <GanttContent />
      <AddTaskDialog />
      <EditRecordDialog />
    </Container>
  );
};
