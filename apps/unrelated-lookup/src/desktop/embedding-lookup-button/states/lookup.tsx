import {
  getCurrentRecord,
  getFieldValueAsString,
  type kintoneAPI,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import { Button } from '@mui/material';
import { atom } from '@repo/jotai';
import { atomFamily } from 'jotai-family';
import { enqueueSnackbar } from 'notistack';
import type { KeyboardEvent, SetStateAction } from 'react';
import { clone } from 'remeda';
import { getDstField } from '@/desktop/common';
import { isAlreadyLookupedAtom } from '@/desktop/states';
import { t } from '@/lib/i18n';
import { apply, clearLookup, lookup } from '../action';
import type { AttachmentProps } from '../app';
import { loadingCountAtom } from './common';
import {
  dialogLoadingAtom,
  dialogPageIndexAtom,
  focusedRowIndexAtom,
  isDialogShownAtom,
} from './dialog';
import { currentRecordAtom } from './kintone';
import {
  areAttachmentsEqual,
  isRecordCacheEnabledAtom,
  pluginConditionAtom,
  searchInputAtom,
} from './plugin';
import { filteredRecordsAtom } from './records';

export const handleLookupAtom = atomFamily(
  (attachmentProps: AttachmentProps) =>
    atom(null, async (get, set) => {
      const { conditionId, rowIndex } = attachmentProps;
      try {
        set(loadingCountAtom(conditionId), (c) => c + 1);
        set(isAlreadyLookupedAtom(attachmentProps), false);
        set(dialogPageIndexAtom(attachmentProps), 1);
        set(isRecordCacheEnabledAtom(conditionId), true);

        const condition = get(pluginConditionAtom(conditionId));
        const conditionType = condition.type;

        if (conditionType === 'subtable' && rowIndex === undefined) {
          throw new Error(t('desktop.toast.error.missingRowNumberInSubtableMode'));
        }

        const { record } = getCurrentRecord();
        set(currentRecordAtom, record);

        const dstField = getDstField({ condition, record, rowIndex });
        const input = dstField ? getFieldValueAsString(dstField) : '';

        set(searchInputAtom(attachmentProps), input);

        if (!input) {
          set(isDialogShownAtom(attachmentProps), true);
          return;
        }

        const setShown = (value: SetStateAction<boolean>) =>
          set(isDialogShownAtom(attachmentProps), value);

        const lookuped = await lookup({
          condition,
          record,
          attachmentProps,
          option: { input, enqueueSnackbar, setShown },
        });

        setCurrentRecord({ record: lookuped });
      } catch (error) {
        console.error(error);
        if (error instanceof Error) {
          enqueueSnackbar(error.message, { variant: 'error' });
        } else {
          enqueueSnackbar(t('desktop.toast.error.unknown'), { variant: 'error' });
        }
        throw error;
      } finally {
        set(loadingCountAtom(conditionId), (c) => c - 1);
      }
    }),
  areAttachmentsEqual
);

export const handleLookupClearAtom = atomFamily(
  (attachmentProps: AttachmentProps) =>
    atom(null, async (get, set) => {
      const { conditionId } = attachmentProps;
      const condition = get(pluginConditionAtom(conditionId));
      const prevRecord = clone(getCurrentRecord()!.record);
      await clearLookup({ condition, attachmentProps });

      const undo = () => {
        setCurrentRecord({ record: prevRecord });
        set(isAlreadyLookupedAtom(attachmentProps), true);
        enqueueSnackbar(t('desktop.toast.success.undo'), { variant: 'success' });
      };

      enqueueSnackbar(t('desktop.toast.success.clear'), {
        variant: 'success',
        action: (
          <Button onClick={undo} color='inherit' variant='outlined' size='small'>
            {t('desktop.toast.action.undo')}
          </Button>
        ),
      });
    }),
  areAttachmentsEqual
);

export const handleLookupDialogRowClickAtom = atomFamily(
  (attachmentProps: AttachmentProps) =>
    atom(null, async (get, set, sourceRecord: kintoneAPI.RecordData) => {
      try {
        const condition = get(pluginConditionAtom(attachmentProps.conditionId));
        set(dialogLoadingAtom(attachmentProps), true);
        const { record } = getCurrentRecord();
        const applied = await apply({
          condition,
          targetRecord: record,
          sourceRecord,
          attachmentProps,
          option: { enqueueSnackbar },
        });
        setCurrentRecord({ record: applied });
        set(isDialogShownAtom(attachmentProps), false);
      } catch (error) {
        console.error(error);
        if (error instanceof Error) {
          enqueueSnackbar(error.message, { variant: 'error' });
        } else {
          enqueueSnackbar('ルックアップ時にエラーが発生しました', { variant: 'error' });
        }
      } finally {
        set(dialogLoadingAtom(attachmentProps), false);
      }
    }),
  areAttachmentsEqual
);

export const handleSearchInputKeyDownAtom = atomFamily(
  (attachmentProps: AttachmentProps) =>
    atom(null, async (get, set, event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter') {
        const filteredRecords = await get(filteredRecordsAtom(attachmentProps));
        const focusedRowIndex = get(focusedRowIndexAtom(attachmentProps));
        if (
          filteredRecords.length === 0 ||
          (filteredRecords.length > 1 && focusedRowIndex === -1)
        ) {
          return;
        }
        try {
          const recordIndex = focusedRowIndex === -1 ? 0 : focusedRowIndex;
          const sourceRecord = filteredRecords[recordIndex];
          if (!sourceRecord) {
            return;
          }
          set(dialogLoadingAtom(attachmentProps), true);
          const condition = get(pluginConditionAtom(attachmentProps.conditionId));
          const { record } = getCurrentRecord();
          const applied = await apply({
            condition,
            targetRecord: record,
            sourceRecord,
            attachmentProps,
            option: { enqueueSnackbar },
          });
          setCurrentRecord({ record: applied });
          set(isDialogShownAtom(attachmentProps), false);
        } finally {
          set(dialogLoadingAtom(attachmentProps), false);
        }
      }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const filteredRecords = await get(filteredRecordsAtom(attachmentProps));
        const focusedRowIndex = get(focusedRowIndexAtom(attachmentProps));
        if (filteredRecords.length === 0) {
          return;
        }
        let nextFocusedRowIndex = focusedRowIndex;
        if (event.key === 'ArrowDown') {
          nextFocusedRowIndex = Math.min(focusedRowIndex + 1, filteredRecords.length - 1);
        } else if (event.key === 'ArrowUp') {
          nextFocusedRowIndex = Math.max(focusedRowIndex - 1, -1);
        }
        set(focusedRowIndexAtom(attachmentProps), nextFocusedRowIndex);
      }
    }),
  areAttachmentsEqual
);
