import styled from '@emotion/styled';
import { isMobile } from '@konomi-app/kintone-utilities';
import { useAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import { EmptyState, EditRecordDialog as SharedEditRecordDialog } from '@repo/ui';
import { type FC, useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  buildColumnFieldUpdate,
  type ColumnOption,
  findStatusAction,
  getColumnUpdateStrategy,
  getStatusColumnOptions,
  isEntityColumnFieldType,
} from '@/lib/column-field';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getConditionFieldCodes } from '@/lib/plugin';
import {
  type KanbanCard as KanbanCardType,
  type KanbanLayoutResult,
  useKanbanLayout,
} from '../hooks/use-kanban-layout';
import {
  buildKanbanInlineCreateUrl,
  KANBAN_INLINE_CREATE_CANCELLED_MESSAGE,
  KANBAN_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE,
} from '../inline-create';
import {
  addCardDialogOpenAtom,
  addCardInitialGroupAtom,
  addCardInitialStatusAtom,
  currentConditionAtom,
  draggingCardIdAtom,
  dropTargetAtom,
  editRecordDialogAtom,
  filterAssigneeAtom,
  filterDeadlineBucketAtom,
  filterPriorityAtom,
  isNoRecordsAtom,
  kanbanAppIdAtom,
  kanbanAppStatusAtom,
  kanbanFormFieldsAtom,
  kanbanQueryConditionAtom,
  kanbanRecordsAtom,
  kanbanSearchQueryAtom,
} from '../public-state';
import {
  addNewCard,
  deleteCard,
  duplicateCard,
  refreshRecords,
  refreshSingleRecord,
  updateCardFields,
  updateCardProcessStatus,
} from '../record-operations';
import { AddCardDialog } from './add-card-dialog';
import { EditRecordDialog } from './edit-record-dialog';
import { FlatColumn, GroupedColumn } from './kanban-column';
import { KanbanToolbar } from './kanban-toolbar';
import { KanbanSkeleton } from './skeleton-loader';

const BoardWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f0f2f5;

  @media print {
    height: auto;
  }
`;

const ADD_CARD_CLOSE_MESSAGE_TYPES = [
  KANBAN_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE,
  KANBAN_INLINE_CREATE_CANCELLED_MESSAGE,
];

const ColumnsWrapper = styled.div`
  display: flex;
  gap: 16px;
  padding: 20px;
  overflow-x: auto;
  flex: 1;
  align-items: flex-start;

  /* スクロール領域は印刷時に見切れるため、折り返して全カラムを印刷範囲に収める */
  @media print {
    overflow-x: visible;
    flex-wrap: wrap;
  }
`;

/** 全フィールドコード配列を取得するヘルパー */
const getFieldCodes = getConditionFieldCodes;

export const KanbanBoard: FC = () => {
  const condition = useAtomValue(currentConditionAtom);
  const primitiveRecords = useAtomValue(kanbanRecordsAtom);
  const records = useDeferredValue(primitiveRecords);
  const noRecords = useAtomValue(isNoRecordsAtom);
  const appId = useAtomValue(kanbanAppIdAtom);
  const queryCondition = useAtomValue(kanbanQueryConditionAtom);
  const formFields = useAtomValue(kanbanFormFieldsAtom);
  const appStatus = useAtomValue(kanbanAppStatusAtom);
  const [searchQuery, setSearchQuery] = useAtom(kanbanSearchQueryAtom);
  const filterAssignee = useAtomValue(filterAssigneeAtom);
  const filterPriority = useAtomValue(filterPriorityAtom);
  const filterDeadlineBucket = useAtomValue(filterDeadlineBucketAtom);
  const filters = useMemo(
    () => ({
      assignee: filterAssignee,
      priority: filterPriority,
      deadlineBucket: filterDeadlineBucket,
    }),
    [filterAssignee, filterPriority, filterDeadlineBucket]
  );
  const [dialogOpen, setDialogOpen] = useAtom(addCardDialogOpenAtom);
  const [initialStatus, setInitialStatus] = useAtom(addCardInitialStatusAtom);
  const [initialGroup, setInitialGroup] = useAtom(addCardInitialGroupAtom);
  const [_editDialog, setEditDialog] = useAtom(editRecordDialogAtom);
  const setDraggingCardId = useSetAtom(draggingCardIdAtom);
  const setDropTarget = useSetAtom(dropTargetAtom);
  const [saving, setSaving] = useState(false);
  /**
   * 追加ダイアログを開いている間のエラー。
   * ダイアログは最上位レイヤー（top layer）に描画されトーストより前面に来るため、トーストではなくダイアログ内に表示する。
   */
  const [addCardError, setAddCardError] = useState<string | null>(null);

  const dragCardRef = useRef<KanbanCardType | null>(null);
  // dropTarget の現在値キャッシュ（同一値更新を回避）
  const dropTargetCacheRef = useRef<{ status: string; group: string } | null>(null);

  const statusFieldType = useMemo(
    () => formFields.find((field) => field.code === condition?.statusFieldCode)?.type ?? '',
    [formFields, condition?.statusFieldCode]
  );
  const groupFieldType = useMemo(
    () => formFields.find((field) => field.code === condition?.columnGroupFieldCode)?.type ?? '',
    [formFields, condition?.columnGroupFieldCode]
  );

  const processStatusOptions = useMemo(() => getStatusColumnOptions(appStatus), [appStatus]);

  const layout: KanbanLayoutResult = useKanbanLayout({
    records,
    condition: condition!,
    formFields,
    searchQuery,
    filters,
    processStatusOptions,
  });

  const addCardDialogStatus = initialStatus ?? layout.statusOptions[0]?.key ?? '';
  const addCardDialogStatusOption = useMemo<ColumnOption>(
    () =>
      layout.statusOptions.find((option) => option.key === addCardDialogStatus) ?? {
        key: addCardDialogStatus,
        label: addCardDialogStatus,
      },
    [layout.statusOptions, addCardDialogStatus]
  );
  const addCardDialogStatusLabel = addCardDialogStatusOption.label;
  const addCardInitialGroupOption = useMemo<ColumnOption | null>(
    () =>
      initialGroup === null
        ? null
        : (layout.groupOptions.find((option) => option.key === initialGroup) ?? {
            key: initialGroup,
            label: initialGroup,
          }),
    [layout.groupOptions, initialGroup]
  );

  const handleCloseAddCard = useCallback(() => {
    setDialogOpen(false);
    setInitialStatus(null);
    setInitialGroup(null);
    setAddCardError(null);
  }, [setDialogOpen, setInitialStatus, setInitialGroup]);

  const handleCloseStandardAddCard = useCallback(async () => {
    handleCloseAddCard();

    if (!condition) {
      return;
    }

    try {
      await refreshRecords({
        appId,
        fields: getConditionFieldCodes(condition),
        query: queryCondition,
        guestSpaceId: GUEST_SPACE_ID,
      });
    } catch (error) {
      console.error('[kanban] Failed to refresh records after create:', error);
      toast.error(t('desktop.toast.addCardRefreshError'));
    }
  }, [appId, condition, queryCondition, handleCloseAddCard]);

  const standardCreateUrl = useMemo(() => {
    if (!dialogOpen || !condition || condition.recordCreateMode !== 'standard') {
      return '';
    }

    return buildKanbanInlineCreateUrl({
      condition,
      status: addCardDialogStatusOption,
      statusFieldType,
      group: addCardInitialGroupOption,
      groupFieldType,
    });
  }, [
    dialogOpen,
    condition,
    addCardDialogStatusOption,
    addCardInitialGroupOption,
    statusFieldType,
    groupFieldType,
  ]);

  const addCardDialogTitle = addCardDialogStatusLabel
    ? t('desktop.addCard.titleWithColumn', addCardDialogStatusLabel)
    : t('desktop.addCard.title');

  // ─── ドラッグ＆ドロップ ──────────────

  const handleDragStart = useCallback(
    (_e: React.DragEvent, card: KanbanCardType) => {
      dragCardRef.current = card;
      setDraggingCardId(card.id);
    },
    [setDraggingCardId]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, status: string, group: string) => {
      e.preventDefault();
      const prev = dropTargetCacheRef.current;
      if (prev && prev.status === status && prev.group === group) {
        return;
      }
      const next = { status, group };
      dropTargetCacheRef.current = next;
      setDropTarget(next);
    },
    [setDropTarget]
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      const related = e.relatedTarget as Node | null;
      if (!related || !(e.currentTarget as HTMLElement).contains(related)) {
        dropTargetCacheRef.current = null;
        setDropTarget(null);
      }
    },
    [setDropTarget]
  );

  const handleDragEnd = useCallback(() => {
    dragCardRef.current = null;
    dropTargetCacheRef.current = null;
    setDraggingCardId(null);
    setDropTarget(null);
  }, [setDraggingCardId, setDropTarget]);

  /**
   * カラムフィールドの値を目的のカラムへ変更する。
   *
   * 通常のフィールドはレコード更新APIで、プロセス管理のステータスは
   * 対応するアクションを解決してステータス更新APIで変更する。
   */
  const moveCardToColumn = useCallback(
    async (card: KanbanCardType, targetStatus: string, targetGroup: string): Promise<boolean> => {
      if (!condition) {
        return false;
      }

      const updates: Record<string, { value: unknown }> = {};
      let statusAction: string | null = null;
      const wantsStatusChange = !!condition.statusFieldCode && card.status !== targetStatus;
      const wantsGroupChange =
        layout.isGrouped && !!condition.columnGroupFieldCode && card.groupValue !== targetGroup;

      if (wantsStatusChange) {
        const strategy = getColumnUpdateStrategy(statusFieldType);
        if (strategy === 'none') {
          toast.error(t('desktop.toast.columnNotEditable'));
          return false;
        }
        if (strategy === 'status') {
          statusAction = findStatusAction(appStatus?.actions, card.status, targetStatus);
          if (!statusAction) {
            toast.error(t('desktop.toast.statusTransitionUnavailable'));
            return false;
          }
        } else {
          const update = buildColumnFieldUpdate({
            fieldType: statusFieldType,
            targetKey: targetStatus,
            currentValue: (card.record[condition.statusFieldCode] as { value: unknown })?.value,
          });
          if (update) {
            updates[condition.statusFieldCode] = update;
          }
        }
      }

      if (wantsGroupChange) {
        const update = buildColumnFieldUpdate({
          fieldType: groupFieldType,
          targetKey: targetGroup,
          currentValue: (card.record[condition.columnGroupFieldCode] as { value: unknown })?.value,
        });
        if (!update) {
          toast.error(t('desktop.toast.columnNotEditable'));
          return false;
        }
        updates[condition.columnGroupFieldCode] = update;
      }

      if (!statusAction && Object.keys(updates).length === 0) {
        return false;
      }

      // ユーザー／組織／グループ選択は `code` しか書き込めず表示名が欠けるため、
      // プロセス管理のステータス更新（作業者が変化する）と同様に再取得が必要になる。
      const needsRefresh =
        !!statusAction ||
        (wantsStatusChange && isEntityColumnFieldType(statusFieldType)) ||
        (wantsGroupChange && isEntityColumnFieldType(groupFieldType));

      try {
        if (Object.keys(updates).length > 0) {
          await updateCardFields({
            appId,
            taskId: card.id,
            updates,
            guestSpaceId: GUEST_SPACE_ID,
          });
        }
        if (statusAction) {
          await updateCardProcessStatus({
            appId,
            taskId: card.id,
            action: statusAction,
            guestSpaceId: GUEST_SPACE_ID,
          });
        }
        if (needsRefresh) {
          await refreshSingleRecord({
            appId,
            taskId: card.id,
            fields: getFieldCodes(condition),
            guestSpaceId: GUEST_SPACE_ID,
          });
        }
        return true;
      } catch (error) {
        console.error('[kanban] Failed to move card:', error);
        toast.error(t('desktop.toast.moveError'));
        return false;
      }
    },
    [appId, appStatus, condition, groupFieldType, layout.isGrouped, statusFieldType]
  );

  const handleDrop = useCallback(
    async (_e: React.DragEvent, targetStatus: string, targetGroup: string) => {
      const card = dragCardRef.current;
      dragCardRef.current = null;
      dropTargetCacheRef.current = null;
      setDraggingCardId(null);
      setDropTarget(null);
      if (!card) {
        return;
      }

      const targetLabel =
        layout.statusOptions.find((option) => option.key === targetStatus)?.label ?? targetStatus;

      if (await moveCardToColumn(card, targetStatus, targetGroup)) {
        toast.success(t('desktop.toast.moveSuccess', targetLabel || t('desktop.noStatus')));
      }
    },
    [layout.statusOptions, moveCardToColumn, setDraggingCardId, setDropTarget]
  );

  // ─── カード操作 ──────────────

  const handleCardClick = useCallback((card: KanbanCardType) => {
    const url = `${location.pathname}show${isMobile() ? '?' : '#'}record=${card.id}`;
    window.open(url, '_blank');
  }, []);

  const handleOpenRecord = useCallback((card: KanbanCardType) => {
    window.open(`${location.pathname}show${isMobile() ? '?' : '#'}record=${card.id}`, '_blank');
  }, []);

  const handleEditRecord = useCallback(
    (card: KanbanCardType) => {
      setEditDialog({ taskId: card.id, taskTitle: card.title });
    },
    [setEditDialog]
  );

  const handleDeleteRecord = useCallback(
    async (card: KanbanCardType) => {
      const confirmed = window.confirm(t('desktop.contextMenu.deleteConfirm', card.title));
      if (!confirmed) {
        return;
      }
      try {
        await deleteCard({ appId, taskId: card.id, guestSpaceId: GUEST_SPACE_ID });
        toast.success(t('desktop.toast.deleteSuccess'));
      } catch {
        toast.error(t('desktop.toast.deleteError'));
      }
    },
    [appId]
  );

  const handleDuplicateRecord = useCallback(
    async (card: KanbanCardType) => {
      try {
        await duplicateCard({
          appId,
          record: card.record,
          guestSpaceId: GUEST_SPACE_ID,
        });
        toast.success(t('desktop.toast.duplicateSuccess'));
        await refreshRecords({
          appId,
          fields: getFieldCodes(condition!),
          query: queryCondition,
          guestSpaceId: GUEST_SPACE_ID,
        });
      } catch {
        toast.error(t('desktop.toast.duplicateError'));
      }
    },
    [appId, condition, queryCondition]
  );

  const handleChangeStatus = useCallback(
    async (card: KanbanCardType, newStatus: string) => {
      const targetLabel =
        layout.statusOptions.find((option) => option.key === newStatus)?.label ?? newStatus;

      if (await moveCardToColumn(card, newStatus, card.groupValue)) {
        toast.success(t('desktop.toast.moveSuccess', targetLabel || t('desktop.noStatus')));
      }
    },
    [layout.statusOptions, moveCardToColumn]
  );

  // ─── 新規カード追加 ──────────────

  const handleAddCard = useCallback(
    (status?: string, group?: string) => {
      setInitialStatus(status ?? null);
      setInitialGroup(group ?? null);
      setAddCardError(null);
      setDialogOpen(true);
    },
    [setInitialStatus, setInitialGroup, setDialogOpen]
  );

  const handleSaveNewCard = useCallback(
    async (title: string, status: string) => {
      if (!title.trim()) {
        setAddCardError(t('desktop.toast.addCardTitleRequired'));
        return;
      }
      if (!condition) {
        return;
      }
      setAddCardError(null);
      setSaving(true);
      // 追加に成功してダイアログを閉じた後のエラー（再取得の失敗）は、ダイアログがないのでトーストで出す
      let isDialogClosed = false;
      try {
        const record: Record<string, { value: unknown }> = {
          [condition.titleFieldCode]: { value: title },
        };

        // 書き込めないカラムフィールド（ステータス・計算など）は初期値を指定できない
        const statusUpdate = buildColumnFieldUpdate({
          fieldType: statusFieldType,
          targetKey: status,
        });
        if (statusUpdate && condition.statusFieldCode) {
          record[condition.statusFieldCode] = statusUpdate;
        }

        // 2階層モード: グループフィールドも設定
        if (initialGroup && condition.columnGroupFieldCode) {
          const groupUpdate = buildColumnFieldUpdate({
            fieldType: groupFieldType,
            targetKey: initialGroup,
          });
          if (groupUpdate) {
            record[condition.columnGroupFieldCode] = groupUpdate;
          }
        }

        await addNewCard({ appId, record, guestSpaceId: GUEST_SPACE_ID });
        toast.success(t('desktop.toast.addCardSuccess'));
        handleCloseAddCard();
        isDialogClosed = true;
        await refreshRecords({
          appId,
          fields: getFieldCodes(condition),
          query: queryCondition,
          guestSpaceId: GUEST_SPACE_ID,
        });
      } catch {
        if (isDialogClosed) {
          toast.error(t('desktop.toast.addCardError'));
        } else {
          setAddCardError(t('desktop.toast.addCardError'));
        }
      } finally {
        setSaving(false);
      }
    },
    [
      appId,
      condition,
      queryCondition,
      initialGroup,
      handleCloseAddCard,
      statusFieldType,
      groupFieldType,
    ]
  );

  if (!condition) {
    return null;
  }

  if (records.length === 0 && !noRecords) {
    return <KanbanSkeleton />;
  }

  return (
    <BoardWrapper>
      <KanbanToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onAddCard={() => handleAddCard()}
      />
      {noRecords || layout.groups.length === 0 ? (
        <EmptyState message={t('desktop.noRecords')} />
      ) : (
        <ColumnsWrapper>
          {layout.isGrouped
            ? layout.groups.map((group) => (
                <GroupedColumn
                  key={group.key}
                  group={group}
                  statusOptions={layout.statusOptions}
                  isCardMovable={layout.isStatusMovable || layout.isGroupMovable}
                  isStatusMovable={layout.isStatusMovable}
                  wipLimit={condition.wipLimit}
                  onCardClick={handleCardClick}
                  onOpenRecord={handleOpenRecord}
                  onEditRecord={handleEditRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onDuplicateRecord={handleDuplicateRecord}
                  onChangeStatus={handleChangeStatus}
                  onAddCard={handleAddCard}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDragEnd={handleDragEnd}
                  onDrop={handleDrop}
                />
              ))
            : layout.groups.map((group) => (
                <FlatColumn
                  key={group.key}
                  status={group.key}
                  statusLabel={group.label}
                  color={group.color}
                  cards={group.subColumns[0]?.cards ?? []}
                  statusOptions={layout.statusOptions}
                  isCardMovable={layout.isStatusMovable}
                  isStatusMovable={layout.isStatusMovable}
                  wipLimit={condition.wipLimit}
                  onCardClick={handleCardClick}
                  onOpenRecord={handleOpenRecord}
                  onEditRecord={handleEditRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onDuplicateRecord={handleDuplicateRecord}
                  onChangeStatus={handleChangeStatus}
                  onAddCard={handleAddCard}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDragEnd={handleDragEnd}
                  onDrop={handleDrop}
                />
              ))}
        </ColumnsWrapper>
      )}
      {condition.recordCreateMode === 'standard' ? (
        <SharedEditRecordDialog
          open={dialogOpen && Boolean(appId)}
          title={addCardDialogTitle}
          loadingText={t('desktop.addCard.loading')}
          editUrl={standardCreateUrl}
          closeMessageTypes={ADD_CARD_CLOSE_MESSAGE_TYPES}
          onClose={handleCloseStandardAddCard}
        />
      ) : (
        <AddCardDialog
          open={dialogOpen}
          initialStatus={addCardDialogStatus}
          initialStatusLabel={addCardDialogStatusLabel}
          statusOptions={layout.statusOptions}
          saving={saving}
          errorMessage={addCardError}
          onClose={handleCloseAddCard}
          onSave={handleSaveNewCard}
        />
      )}
      <EditRecordDialog />
    </BoardWrapper>
  );
};
