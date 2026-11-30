import styled from '@emotion/styled';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { EditRecordDialog as SharedEditRecordDialog } from '@repo/ui';
import { toast } from '@repo/ui/web-components';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, useCallback, useMemo, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getGanttRecordFieldCodes } from '@/lib/plugin';
import {
  buildGanttInlineCreateUrl,
  GANTT_INLINE_CREATE_CANCELLED_MESSAGE,
  GANTT_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE,
} from '../inline-create';
import {
  addTaskDialogOpenAtom,
  addTaskInitialCategoryPathAtom,
  currentConditionAtom,
  ganttAppIdAtom,
} from '../public-state';
import { createNewTask, refreshRecords } from '../record-operations';

const FormField = styled.div`
  margin-bottom: 16px;
`;

const CLOSE_MESSAGE_TYPES = [
  GANTT_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE,
  GANTT_INLINE_CREATE_CANCELLED_MESSAGE,
];

function formatToday(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const AddTaskDialog: FC = () => {
  const open = useAtomValue(addTaskDialogOpenAtom);
  const setOpen = useSetAtom(addTaskDialogOpenAtom);
  const initialCategoryPath = useAtomValue(addTaskInitialCategoryPathAtom);
  const setInitialCategoryPath = useSetAtom(addTaskInitialCategoryPathAtom);
  const condition = useAtomValue(currentConditionAtom);
  const appId = useAtomValue(ganttAppIdAtom);

  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(formatToday());
  const [endDate, setEndDate] = useState(formatToday());
  const [saving, setSaving] = useState(false);

  const resetDialogState = useCallback(() => {
    setOpen(false);
    setInitialCategoryPath(null);
    setTitle('');
    setStartDate(formatToday());
    setEndDate(formatToday());
  }, [setOpen, setInitialCategoryPath]);

  const handleClose = useCallback(() => {
    resetDialogState();
  }, [resetDialogState]);

  const handleStandardClose = useCallback(async () => {
    resetDialogState();

    if (!condition || !appId) {
      return;
    }

    try {
      const fields = getGanttRecordFieldCodes(condition);

      await refreshRecords({
        appId,
        fields,
        guestSpaceId: GUEST_SPACE_ID,
      });
    } catch (error) {
      console.error('[gantt] Failed to refresh records after create:', error);
      toast.error(t('desktop.toast.addTaskRefreshError'));
    }
  }, [condition, appId, resetDialogState]);

  const handleSave = useCallback(async () => {
    if (!condition || !appId) {
      return;
    }

    if (!title.trim()) {
      toast.warning(t('desktop.toast.addTaskTitleRequired'));
      return;
    }

    if (!startDate || !endDate) {
      toast.warning(t('desktop.toast.addTaskDateRequired'));
      return;
    }

    if (startDate > endDate) {
      toast.warning(t('desktop.toast.addTaskDateInvalid'));
      return;
    }

    setSaving(true);

    try {
      await createNewTask({
        appId,
        titleFieldCode: condition.titleFieldCode,
        startDateFieldCode: condition.startDateFieldCode,
        endDateFieldCode: condition.endDateFieldCode,
        title: title.trim(),
        startDate,
        endDate,
        categoryFields: initialCategoryPath ?? undefined,
        guestSpaceId: GUEST_SPACE_ID,
      });

      const fields = getGanttRecordFieldCodes(condition);

      await refreshRecords({
        appId,
        fields,
        guestSpaceId: GUEST_SPACE_ID,
      });

      toast.success(t('desktop.toast.addTaskSuccess'));
      handleClose();
    } catch (error) {
      console.error('[gantt] Failed to create task:', error);
      toast.error(t('desktop.toast.addTaskError'));
    } finally {
      setSaving(false);
    }
  }, [condition, appId, title, startDate, endDate, initialCategoryPath, handleClose]);

  // カテゴリーを持つ場合のダイアログタイトル
  const dialogTitle =
    initialCategoryPath && initialCategoryPath.length > 0
      ? t(
          'desktop.addTask.titleWithCategory',
          initialCategoryPath[initialCategoryPath.length - 1]?.value || t('desktop.noGroup')
        )
      : t('desktop.addTask.title');

  const standardCreateUrl = useMemo(() => {
    if (!open || !condition || condition.recordCreateMode !== 'standard') {
      return '';
    }

    return buildGanttInlineCreateUrl({ condition, categoryPath: initialCategoryPath });
  }, [open, condition, initialCategoryPath]);

  if (condition?.recordCreateMode === 'standard') {
    return (
      <SharedEditRecordDialog
        open={open && Boolean(appId)}
        title={dialogTitle}
        loadingText={t('desktop.addTask.loading')}
        editUrl={standardCreateUrl}
        closeMessageTypes={CLOSE_MESSAGE_TYPES}
        onClose={handleStandardClose}
      />
    );
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth='sm' fullWidth>
      <DialogTitle>{dialogTitle}</DialogTitle>
      <DialogContent>
        {initialCategoryPath && initialCategoryPath.length > 0 && (
          <FormField>
            <Typography variant='caption' color='text.secondary' gutterBottom display='block'>
              {t('desktop.addTask.fieldCategory')}
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
              {initialCategoryPath.map((entry) => (
                <Chip
                  key={entry.fieldCode}
                  label={entry.value || t('desktop.noGroup')}
                  size='small'
                  variant='outlined'
                />
              ))}
            </Box>
          </FormField>
        )}
        <FormField>
          <TextField
            label={t('desktop.addTask.fieldTitle')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            fullWidth
            required
            autoFocus
            margin='dense'
          />
        </FormField>
        <FormField>
          <TextField
            label={t('desktop.addTask.fieldStartDate')}
            type='date'
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            fullWidth
            required
            margin='dense'
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </FormField>
        <FormField>
          <TextField
            label={t('desktop.addTask.fieldEndDate')}
            type='date'
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            fullWidth
            required
            margin='dense'
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </FormField>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={saving}>
          {t('desktop.addTask.cancel')}
        </Button>
        <Button onClick={handleSave} variant='contained' disabled={saving}>
          {saving ? t('desktop.addTask.saving') : t('desktop.addTask.save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
