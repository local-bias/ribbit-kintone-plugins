import {
  Alert,
  Badge,
  Checkbox,
  IconButton,
  SearchField,
  SegmentedControl,
  SelectField,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { AlertTriangle, Copy, Info, ListChecks } from 'lucide-react';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { bulkEditRowsAtom } from '@/config/states/kintone';
import { newElementPolicyAtom, pluginConditionsAtom } from '@/config/states/plugin';
import {
  applyAssignments,
  type BulkEditAssignments,
  type BulkEditElementRow,
  type BulkEditElementType,
  type BulkEditMarkerRow,
  type BulkEditTypeFilter,
  countAnonymousElements,
  countUnassignedElements,
  filterBulkEditRows,
  getGroupAssignmentKeys,
  getUniqueElementRows,
  readAssignments,
  toggleAllAssignments,
  toggleAssignment,
  toggleGroupAssignments,
  toggleRowAssignments,
} from '@/lib/bulk-edit';
import { t } from '@/lib/i18n';
import type { NewElementPolicy } from '@/schema/plugin-config';

const TYPE_LABEL_KEYS = {
  field: 'config.common.bulkEdit.type.field',
  group: 'config.common.bulkEdit.type.group',
  space: 'config.common.bulkEdit.type.space',
  label: 'config.common.bulkEdit.type.label',
  hr: 'config.common.bulkEdit.type.hr',
} as const satisfies Record<BulkEditElementType, Parameters<typeof t>[0]>;

const TYPE_FILTER_OPTIONS: { value: BulkEditTypeFilter; label: string }[] = [
  { value: 'all', label: t('config.common.bulkEdit.filterType.all') },
  { value: 'field', label: t('config.common.bulkEdit.type.field') },
  { value: 'group', label: t('config.common.bulkEdit.type.group') },
  { value: 'space', label: t('config.common.bulkEdit.type.space') },
  { value: 'label', label: t('config.common.bulkEdit.type.label') },
  { value: 'hr', label: t('config.common.bulkEdit.type.hr') },
];

const NEW_ELEMENT_POLICY_OPTIONS: { value: NewElementPolicy; label: string }[] = [
  { value: 'show', label: t('config.common.bulkEdit.newElement.show') },
  { value: 'hide', label: t('config.common.bulkEdit.newElement.hide') },
];

/** 要素IDが未設定で、割り当ての対象にできない行のメッセージ */
const MARKER_MESSAGE_KEYS = {
  anonymousSpace: 'config.common.bulkEdit.anonymousSpace',
  anonymousLabel: 'config.common.bulkEdit.anonymousLabel',
  anonymousHr: 'config.common.bulkEdit.anonymousHr',
} as const satisfies Record<BulkEditMarkerRow['kind'], Parameters<typeof t>[0]>;

/** タブ名が未設定の場合に、サイドバーと同じ表記へ倒します */
const getTabLabel = (tabName: string): string =>
  tabName || t('common.config.sidebar.tab.defaultLabel');

function ElementName(props: {
  row: BulkEditElementRow;
  unassigned: boolean;
  assignedTabCount: number;
  totalTabCount: number;
  onToggleRow: (assigned: boolean) => void;
}) {
  const { row, unassigned, assignedTabCount, totalTabCount, onToggleRow } = props;
  const showKeySubtitle = row.name !== row.key;
  const isAllAssigned = totalTabCount > 0 && assignedTabCount === totalTabCount;
  const isIndeterminate = assignedTabCount > 0 && assignedTabCount < totalTabCount;

  return (
    <div className='flex items-center justify-between gap-2'>
      <div className={`flex min-w-0 items-center gap-2 ${row.nested ? 'pl-6' : ''}`}>
        <Badge>{t(TYPE_LABEL_KEYS[row.type])}</Badge>
        <div className='min-w-0'>
          <div className='flex items-center gap-1'>
            <span className='break-all text-fg'>{row.name}</span>
            {unassigned && (
              <Tooltip content={t('config.common.bulkEdit.unassignedElement')}>
                <AlertTriangle className='size-4 shrink-0 text-warning-fg' aria-hidden='true' />
              </Tooltip>
            )}
            {row.duplicated && (
              <Tooltip content={t('config.common.bulkEdit.duplicated')}>
                <Copy className='size-4 shrink-0 text-warning-fg' aria-hidden='true' />
              </Tooltip>
            )}
          </div>
          {showKeySubtitle && <div className='break-all text-2xs text-fg-subtle'>{row.key}</div>}
        </div>
      </div>
      <Tooltip content={t('config.common.bulkEdit.toggleRow', row.name)}>
        <Checkbox
          checked={isAllAssigned}
          indeterminate={isIndeterminate}
          onCheckedChange={onToggleRow}
          aria-label={t('config.common.bulkEdit.toggleRow', row.name)}
        />
      </Tooltip>
    </div>
  );
}

/** 要素IDが未設定で、割り当ての対象にできない行を描画します */
function MarkerRow({ row, columnCount }: { row: BulkEditMarkerRow; columnCount: number }) {
  return (
    <TableRow>
      <TableCell colSpan={columnCount} className='py-1.5'>
        <div
          className={`flex items-center gap-2 text-xs text-fg-muted ${row.nested ? 'pl-6' : ''}`}
        >
          <Info className='size-4 shrink-0' aria-hidden='true' />
          {t(MARKER_MESSAGE_KEYS[row.kind])}
        </div>
      </TableCell>
    </TableRow>
  );
}

/**
 * 要素IDが未設定の要素についての補足を表示します
 *
 * 要素IDを設定できるようになったのはkintoneの2026年2月8日のアップデート以降のため、
 * 既存アプリの罫線・スペースはほとんどが未設定です。設定画面を開くたびに警告として
 * 目に入ると不具合と受け取られるため、既定では概要のみを畳んだ状態で示します
 */
function AnonymousNotice({ count }: { count: number }) {
  return (
    <Alert tone='info' compact>
      <details>
        <summary className='cursor-pointer'>
          {t('config.common.bulkEdit.anonymous', String(count))}
        </summary>
        <div className='mt-2'>{t('config.common.bulkEdit.anonymousDetail')}</div>
      </details>
    </Alert>
  );
}

function BulkEditTable() {
  const rows = useAtomValue(bulkEditRowsAtom);
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [newElementPolicy, setNewElementPolicy] = useAtom(newElementPolicyAtom);
  const [keyword, setKeyword] = useState('');
  const [typeFilter, setTypeFilter] = useState<BulkEditTypeFilter>('all');
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const assignments = useMemo(() => readAssignments({ rows, conditions }), [rows, conditions]);
  const elementRows = useMemo(() => getUniqueElementRows(rows), [rows]);
  const filteredRows = useMemo(
    () =>
      filterBulkEditRows({
        rows,
        assignments,
        keyword,
        type: typeFilter,
        onlyUnassigned,
      }),
    [rows, assignments, keyword, typeFilter, onlyUnassigned]
  );
  const groupKeysByCode = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const row of rows) {
      if (row.kind === 'element' && row.type === 'group') {
        map.set(row.key, getGroupAssignmentKeys(rows, row.key));
      }
    }
    return map;
  }, [rows]);

  const unassignedCount = countUnassignedElements({ rows, assignments });
  const anonymousCount = countAnonymousElements(rows);
  const isFiltered = keyword.trim() !== '' || typeFilter !== 'all' || onlyUnassigned;
  const visibleElementRows = useMemo(() => getUniqueElementRows(filteredRows), [filteredRows]);
  const conditionIds = useMemo(() => conditions.map((c) => c.id), [conditions]);

  /**
   * 割り当てを変更し、タブ設定へ書き戻します
   *
   * 変更前の割り当ては常に最新のタブ設定から読み直すため、
   * 描画に使用している値が古くなっていても、結果がずれることはありません
   */
  const updateAssignments = useCallback(
    (
      mutate: (assignments: BulkEditAssignments) => BulkEditAssignments,
      policy: NewElementPolicy
    ) => {
      setConditions((prev) =>
        applyAssignments({
          conditions: prev,
          rows,
          assignments: mutate(readAssignments({ rows, conditions: prev })),
          newElementPolicy: policy,
        })
      );
    },
    [rows, setConditions]
  );

  const onToggle = (params: { assignmentKey: string; conditionId: string; assigned: boolean }) => {
    updateAssignments(
      (current) => toggleAssignment({ assignments: current, ...params }),
      newElementPolicy
    );
  };

  const onToggleColumn = (params: { conditionId: string; assigned: boolean }) => {
    updateAssignments(
      (current) =>
        toggleAllAssignments({ assignments: current, rows: visibleElementRows, ...params }),
      newElementPolicy
    );
  };

  const onToggleRow = (params: { assignmentKey: string; assigned: boolean }) => {
    updateAssignments(
      (current) =>
        toggleRowAssignments({
          assignments: current,
          assignmentKey: params.assignmentKey,
          conditionIds,
          assigned: params.assigned,
        }),
      newElementPolicy
    );
  };

  const onToggleGroup = (params: { groupCode: string; conditionId: string; assigned: boolean }) => {
    updateAssignments(
      (current) => toggleGroupAssignments({ assignments: current, rows, ...params }),
      newElementPolicy
    );
  };

  // 保存済みの設定を新しい扱いへ揃えるため、表示結果を保ったまま書き出し方だけを変更する
  const onPolicyChange = (policy: NewElementPolicy) => {
    updateAssignments((current) => current, policy);
    setNewElementPolicy(policy);
  };

  if (conditions.length === 0) {
    return <Alert tone='info'>{t('config.common.bulkEdit.noTabs')}</Alert>;
  }

  if (elementRows.length === 0) {
    return <Alert tone='info'>{t('config.common.bulkEdit.noElements')}</Alert>;
  }

  return (
    <Stack gap='md'>
      {unassignedCount > 0 && (
        <Alert tone='warning' compact>
          {t('config.common.bulkEdit.unassigned', String(unassignedCount))}
        </Alert>
      )}
      {anonymousCount > 0 && <AnonymousNotice count={anonymousCount} />}

      <div className='flex flex-wrap items-center gap-3'>
        <SearchField
          value={keyword}
          onValueChange={setKeyword}
          placeholder={t('config.common.bulkEdit.searchPlaceholder')}
          size='sm'
          width='md'
        />
        <SelectField
          label={t('config.common.bulkEdit.filterType')}
          value={typeFilter}
          options={TYPE_FILTER_OPTIONS}
          size='sm'
          width='sm'
          onChange={(event) => setTypeFilter(event.currentTarget.value as BulkEditTypeFilter)}
        />
        <Checkbox
          label={t('config.common.bulkEdit.onlyUnassigned')}
          checked={onlyUnassigned}
          onCheckedChange={setOnlyUnassigned}
        />
        {isFiltered && (
          <span className='text-xs text-fg-muted'>
            {t(
              'config.common.bulkEdit.filteredCount',
              String(visibleElementRows.length),
              String(elementRows.length)
            )}
          </span>
        )}
      </div>

      <TableContainer maxHeightClassName='max-h-140'>
        <Table stickyHeader>
          <TableHead>
            <TableRow>
              <TableHeaderCell stickyTop stickyStart className='min-w-70'>
                {t('config.common.bulkEdit.element')}
              </TableHeaderCell>
              {conditions.map((condition, index) => {
                const assignedCount = visibleElementRows.filter((row) =>
                  (assignments[row.assignmentKey] ?? []).includes(condition.id)
                ).length;
                const allAssigned =
                  visibleElementRows.length > 0 && assignedCount === visibleElementRows.length;
                const isIndeterminate =
                  assignedCount > 0 && assignedCount < visibleElementRows.length;
                const tabLabel = getTabLabel(condition.tabName);
                return (
                  <TableHeaderCell key={condition.id} stickyTop className='min-w-30 text-center'>
                    <div className='flex flex-col items-center gap-1'>
                      <div className='text-2xs font-normal leading-4 text-fg-subtle'>
                        {`${t('common.config.sidebar.tab.label')}${index + 1}`}
                      </div>
                      <div className='max-w-32 truncate font-semibold text-fg'>{tabLabel}</div>
                      <Checkbox
                        disabled={visibleElementRows.length === 0}
                        checked={allAssigned}
                        indeterminate={isIndeterminate}
                        onCheckedChange={(assigned) =>
                          onToggleColumn({
                            conditionId: condition.id,
                            assigned,
                          })
                        }
                        aria-label={t('config.common.bulkEdit.toggleColumn', tabLabel)}
                      />
                    </div>
                  </TableHeaderCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={conditions.length + 1} className='py-6 text-center'>
                  <span className='text-sm text-fg-muted'>
                    {t('config.common.bulkEdit.noMatchingElements')}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              filteredRows.map((row) => {
                if (row.kind !== 'element') {
                  return <MarkerRow key={row.id} row={row} columnCount={conditions.length + 1} />;
                }
                const assignedTabIds = assignments[row.assignmentKey] ?? [];
                const groupKeys = row.type === 'group' ? (groupKeysByCode.get(row.key) ?? []) : [];
                const hasGroupChildren = groupKeys.length > 1;
                return (
                  <TableRow key={row.id}>
                    <TableCell stickyStart>
                      <ElementName
                        row={row}
                        unassigned={assignedTabIds.length === 0}
                        assignedTabCount={assignedTabIds.length}
                        totalTabCount={conditions.length}
                        onToggleRow={(assigned) =>
                          onToggleRow({ assignmentKey: row.assignmentKey, assigned })
                        }
                      />
                    </TableCell>
                    {conditions.map((condition) => {
                      const tabLabel = getTabLabel(condition.tabName);
                      const allGroupItemsAssigned =
                        hasGroupChildren &&
                        groupKeys.every((key) => (assignments[key] ?? []).includes(condition.id));
                      const groupToggleTitle = t(
                        allGroupItemsAssigned
                          ? 'config.common.bulkEdit.toggleGroupRemove'
                          : 'config.common.bulkEdit.toggleGroup',
                        row.name,
                        tabLabel
                      );
                      return (
                        <TableCell key={condition.id} className='py-1 text-center'>
                          <div className='inline-flex items-center justify-center gap-1'>
                            <Checkbox
                              checked={assignedTabIds.includes(condition.id)}
                              onCheckedChange={(assigned) =>
                                onToggle({
                                  assignmentKey: row.assignmentKey,
                                  conditionId: condition.id,
                                  assigned,
                                })
                              }
                              aria-label={`${row.name} / ${tabLabel}`}
                            />
                            {hasGroupChildren && (
                              <Tooltip content={groupToggleTitle}>
                                <IconButton
                                  size='sm'
                                  tone='neutral'
                                  aria-label={groupToggleTitle}
                                  aria-pressed={allGroupItemsAssigned}
                                  onClick={() =>
                                    onToggleGroup({
                                      groupCode: row.key,
                                      conditionId: condition.id,
                                      assigned: !allGroupItemsAssigned,
                                    })
                                  }
                                >
                                  <ListChecks
                                    className={
                                      allGroupItemsAssigned ? 'size-4 text-primary' : 'size-4'
                                    }
                                  />
                                </IconButton>
                              </Tooltip>
                            )}
                          </div>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack gap='xs'>
        <div className='text-sm font-semibold text-fg'>
          {t('config.common.bulkEdit.newElement.label')}
        </div>
        <div className='text-xs text-fg-muted'>
          {t('config.common.bulkEdit.newElement.description')}
        </div>
        <SegmentedControl
          aria-label={t('config.common.bulkEdit.newElement.label')}
          value={newElementPolicy}
          options={NEW_ELEMENT_POLICY_OPTIONS}
          onValueChange={onPolicyChange}
        />
      </Stack>
    </Stack>
  );
}

function BulkEditError({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return <Alert tone='destructive'>{t('config.error.formLoadFailure', message)}</Alert>;
}

/**
 * アプリのフォームレイアウトを一覧し、要素ごとに表示するタブを割り当てます
 *
 * タブごとの詳細設定と同じ設定情報を、要素を起点として編集するための画面です
 */
export function BulkEdit() {
  return (
    <ErrorBoundary FallbackComponent={({ error }) => <BulkEditError error={error} />}>
      <Suspense fallback={<Skeleton width='full' height='lg' />}>
        <BulkEditTable />
      </Suspense>
    </ErrorBoundary>
  );
}
