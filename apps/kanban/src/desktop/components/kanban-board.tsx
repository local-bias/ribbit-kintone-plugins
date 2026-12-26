import { Button, ConfirmDialog, EmptyState, IframeDialog, rbToast } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Plus, RotateCcw, SearchX } from 'lucide-react';
import {
  type DragEvent,
  type FC,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import { getRecordUrl } from '@/lib/record-url';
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
import { createDragAutoScroller } from '../lib/drag-auto-scroll';
import { startDragToPan } from '../lib/drag-to-pan';
import {
  activeFilterCountAtom,
  addCardDialogOpenAtom,
  addCardInitialGroupAtom,
  addCardInitialStatusAtom,
  clearAllFiltersAtom,
  collapsedLaneKeysAtom,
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
  toggleLaneAtom,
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
import { BoardFrame } from './board-frame';
import { EditRecordDialog } from './edit-record-dialog';
import type { KanbanActions } from './kanban-actions';
import { FlatColumn, GroupedColumn } from './kanban-column';
import { KanbanToolbar } from './kanban-toolbar';
import { KanbanSkeleton } from './skeleton-loader';

const ADD_CARD_CLOSE_MESSAGE_TYPES = [
  KANBAN_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE,
  KANBAN_INLINE_CREATE_CANCELLED_MESSAGE,
] as const;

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
  const activeFilterCount = useAtomValue(activeFilterCountAtom);
  const clearAllFilters = useSetAtom(clearAllFiltersAtom);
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
  const collapsedLaneKeys = useAtomValue(collapsedLaneKeysAtom);
  const toggleLane = useSetAtom(toggleLaneAtom);
  const [saving, setSaving] = useState(false);
  const [deleteTargetCard, setDeleteTargetCard] = useState<KanbanCardType | null>(null);
  const [deleting, setDeleting] = useState(false);
  /**
   * 追加ダイアログを開いている間のエラー。
   * ダイアログ内で直接エラーを伝えることで操作中のコンテキストを保ちやすくする。
   */
  const [addCardError, setAddCardError] = useState<string | null>(null);

  const dragCardRef = useRef<KanbanCardType | null>(null);
  // dropTarget の現在値キャッシュ（同一値更新を回避）
  const dropTargetCacheRef = useRef<{ status: string; group: string } | null>(null);
  const [autoScroller] = useState(createDragAutoScroller);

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
      rbToast.error(t('desktop.toast.addCardRefreshError'));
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
    (e: DragEvent, card: KanbanCardType) => {
      dragCardRef.current = card;
      e.dataTransfer.effectAllowed = 'move';
      // データが空だとドラッグを開始しないブラウザがある
      e.dataTransfer.setData('text/plain', card.title || `#${card.id}`);
      // すぐに見た目を変えると、カーソルに付いてくる画像まで半透明になるため1フレーム遅らせる
      requestAnimationFrame(() => {
        if (dragCardRef.current === card) {
          setDraggingCardId(card.id);
        }
      });
    },
    [setDraggingCardId]
  );

  const handleDragOver = useCallback(
    (e: DragEvent, status: string, group: string) => {
      e.preventDefault();
      if (!dragCardRef.current) {
        return;
      }
      e.dataTransfer.dropEffect = 'move';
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
    (e: DragEvent) => {
      const related = e.relatedTarget as Node | null;
      if (!related || !(e.currentTarget as HTMLElement).contains(related)) {
        dropTargetCacheRef.current = null;
        setDropTarget(null);
      }
    },
    [setDropTarget]
  );

  const handleDragEnd = useCallback(() => {
    autoScroller.stop();
    dragCardRef.current = null;
    dropTargetCacheRef.current = null;
    setDraggingCardId(null);
    setDropTarget(null);
  }, [autoScroller, setDraggingCardId, setDropTarget]);

  const handleBoardDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!dragCardRef.current || !(e.target instanceof Element)) {
      return;
    }
    autoScroller.update({
      board: e.currentTarget,
      list: e.target.closest<HTMLElement>('[data-lane-list]'),
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const handleBoardDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) {
      autoScroller.stop();
    }
  };

  // ドラッグ中に画面を離れても自動スクロールを残さない
  const attachBoardScroller = useCallback(() => () => autoScroller.stop(), [autoScroller]);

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
          rbToast.error(t('desktop.toast.columnNotEditable'));
          return false;
        }
        if (strategy === 'status') {
          statusAction = findStatusAction(appStatus?.actions, card.status, targetStatus);
          if (!statusAction) {
            rbToast.error(t('desktop.toast.statusTransitionUnavailable'));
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
          rbToast.error(t('desktop.toast.columnNotEditable'));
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
        rbToast.error(t('desktop.toast.moveError'));
        return false;
      }
    },
    [appId, appStatus, condition, groupFieldType, layout.isGrouped, statusFieldType]
  );

  const handleDrop = useCallback(
    async (e: DragEvent, targetStatus: string, targetGroup: string) => {
      e.preventDefault();
      const card = dragCardRef.current;
      handleDragEnd();
      if (!card) {
        return;
      }

      const targetLabel =
        layout.statusOptions.find((option) => option.key === targetStatus)?.label ?? targetStatus;

      if (await moveCardToColumn(card, targetStatus, targetGroup)) {
        rbToast.success(t('desktop.toast.moveSuccess', targetLabel || t('desktop.noStatus')));
      }
    },
    [layout.statusOptions, moveCardToColumn, handleDragEnd]
  );

  // ─── カード操作 ──────────────

  const handleOpenRecord = useCallback((card: KanbanCardType) => {
    window.open(getRecordUrl(card.id), '_blank');
  }, []);

  const handleEditRecord = useCallback(
    (card: KanbanCardType) => {
      setEditDialog({ taskId: card.id, taskTitle: card.title });
    },
    [setEditDialog]
  );

  const handleRequestDeleteRecord = useCallback((card: KanbanCardType) => {
    setDeleteTargetCard(card);
  }, []);

  const handleConfirmDeleteRecord = useCallback(async () => {
    if (!deleteTargetCard) {
      return;
    }
    setDeleting(true);
    try {
      await deleteCard({ appId, taskId: deleteTargetCard.id, guestSpaceId: GUEST_SPACE_ID });
      rbToast.success(t('desktop.toast.deleteSuccess'));
      setDeleteTargetCard(null);
    } catch {
      rbToast.error(t('desktop.toast.deleteError'));
    } finally {
      setDeleting(false);
    }
  }, [appId, deleteTargetCard]);

  const handleDuplicateRecord = useCallback(
    async (card: KanbanCardType) => {
      try {
        await duplicateCard({
          appId,
          record: card.record,
          guestSpaceId: GUEST_SPACE_ID,
        });
        rbToast.success(t('desktop.toast.duplicateSuccess'));
        await refreshRecords({
          appId,
          fields: getFieldCodes(condition!),
          query: queryCondition,
          guestSpaceId: GUEST_SPACE_ID,
        });
      } catch {
        rbToast.error(t('desktop.toast.duplicateError'));
      }
    },
    [appId, condition, queryCondition]
  );

  const handleChangeStatus = useCallback(
    async (card: KanbanCardType, newStatus: string) => {
      const targetLabel =
        layout.statusOptions.find((option) => option.key === newStatus)?.label ?? newStatus;

      if (await moveCardToColumn(card, newStatus, card.groupValue)) {
        rbToast.success(t('desktop.toast.moveSuccess', targetLabel || t('desktop.noStatus')));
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
        rbToast.success(t('desktop.toast.addCardSuccess'));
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
          rbToast.error(t('desktop.toast.addCardError'));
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

  const handleClearSearchAndFilters = useCallback(() => {
    setSearchQuery('');
    clearAllFilters();
  }, [setSearchQuery, clearAllFilters]);

  const actions = useMemo<KanbanActions>(
    () => ({
      openRecord: handleOpenRecord,
      editRecord: handleEditRecord,
      deleteRecord: handleRequestDeleteRecord,
      duplicateRecord: handleDuplicateRecord,
      changeStatus: handleChangeStatus,
      addCard: handleAddCard,
      toggleLane,
      dragStart: handleDragStart,
      dragOver: handleDragOver,
      dragLeave: handleDragLeave,
      dragEnd: handleDragEnd,
      drop: handleDrop,
    }),
    [
      handleOpenRecord,
      handleEditRecord,
      handleRequestDeleteRecord,
      handleDuplicateRecord,
      handleChangeStatus,
      handleAddCard,
      toggleLane,
      handleDragStart,
      handleDragOver,
      handleDragLeave,
      handleDragEnd,
      handleDrop,
    ]
  );

  if (!condition) {
    return null;
  }

  if (records.length === 0 && !noRecords) {
    return <KanbanSkeleton />;
  }

  const hasActiveSearchOrFilter = Boolean(searchQuery) || activeFilterCount > 0;
  const totalVisibleCards = layout.groups.reduce((sum, group) => sum + group.totalCards, 0);
  const isFilteredEmpty = !noRecords && hasActiveSearchOrFilter && totalVisibleCards === 0;

  const Lane = layout.isGrouped ? GroupedColumn : FlatColumn;

  return (
    <BoardFrame>
      <KanbanToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onAddCard={() => handleAddCard()}
      />
      {noRecords ? (
        <EmptyState
          title={t('desktop.noRecords')}
          action={
            <Button
              variant='primary'
              size='sm'
              startIcon={<Plus className='size-4' strokeWidth={1.75} />}
              onClick={() => handleAddCard()}
            >
              {t('desktop.toolbar.addCard')}
            </Button>
          }
        />
      ) : isFilteredEmpty ? (
        <EmptyState
          icon={<SearchX className='size-6' strokeWidth={1.5} />}
          title={t('desktop.empty.filteredTitle')}
          description={t('desktop.empty.filteredDescription')}
          action={
            <Button
              variant='outline'
              size='sm'
              startIcon={<RotateCcw className='size-3.5' strokeWidth={1.75} />}
              onClick={handleClearSearchAndFilters}
            >
              {t('desktop.empty.clearAll')}
            </Button>
          }
        />
      ) : layout.groups.length === 0 ? (
        <EmptyState title={t('desktop.noRecords')} />
      ) : (
        // biome-ignore lint/a11y/noStaticElementInteractions: 余白のドラッグはマウス向けの補助操作で、横スクロールはキーボードでも行える
        <div
          ref={attachBoardScroller}
          onPointerDown={startDragToPan}
          onDragOver={handleBoardDragOver}
          onDragLeave={handleBoardDragLeave}
          className='flex min-h-0 flex-1 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-4 p-4 select-none data-panning:cursor-grabbing pointer-coarse:snap-x pointer-coarse:snap-proximity print:flex-wrap print:overflow-visible'
        >
          {layout.groups.map((group) => (
            <Lane
              key={group.key}
              group={group}
              isCollapsed={collapsedLaneKeys.includes(group.key)}
              statusOptions={layout.statusOptions}
              isCardMovable={layout.isStatusMovable || layout.isGroupMovable}
              isStatusMovable={layout.isStatusMovable}
              wipLimit={condition.wipLimit}
              actions={actions}
            />
          ))}
        </div>
      )}
      {condition.recordCreateMode === 'standard' ? (
        <IframeDialog
          open={dialogOpen && Boolean(appId)}
          title={addCardDialogTitle}
          loadingText={t('desktop.addCard.loading')}
          closeLabel={t('desktop.close')}
          src={standardCreateUrl}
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
      <ConfirmDialog
        open={deleteTargetCard !== null}
        onClose={() => setDeleteTargetCard(null)}
        onConfirm={handleConfirmDeleteRecord}
        title={t('desktop.deleteDialog.title')}
        description={
          deleteTargetCard
            ? t(
                'desktop.contextMenu.deleteConfirm',
                deleteTargetCard.title || `#${deleteTargetCard.id}`
              )
            : undefined
        }
        confirmLabel={t('desktop.deleteDialog.confirm')}
        cancelLabel={t('desktop.deleteDialog.cancel')}
        closeLabel={t('desktop.close')}
        tone='destructive'
        loading={deleting}
      />
    </BoardFrame>
  );
};
