import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import PlaylistAddCheckRoundedIcon from '@mui/icons-material/PlaylistAddCheckRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Alert,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from '@mui/material';
import { useAtom, useAtomValue } from 'jotai';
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

const TYPE_FILTER_OPTIONS: { value: BulkEditTypeFilter; labelKey: Parameters<typeof t>[0] }[] = [
  { value: 'all', labelKey: 'config.common.bulkEdit.filterType.all' },
  { value: 'field', labelKey: 'config.common.bulkEdit.type.field' },
  { value: 'group', labelKey: 'config.common.bulkEdit.type.group' },
  { value: 'space', labelKey: 'config.common.bulkEdit.type.space' },
  { value: 'label', labelKey: 'config.common.bulkEdit.type.label' },
  { value: 'hr', labelKey: 'config.common.bulkEdit.type.hr' },
];

/** 要素IDが未設定で、割り当ての対象にできない行のメッセージ */
const MARKER_MESSAGE_KEYS = {
  anonymousSpace: 'config.common.bulkEdit.anonymousSpace',
  anonymousLabel: 'config.common.bulkEdit.anonymousLabel',
  anonymousHr: 'config.common.bulkEdit.anonymousHr',
} as const satisfies Record<BulkEditMarkerRow['kind'], Parameters<typeof t>[0]>;

/** 1列目(要素名)を横スクロールしても隠れないよう固定するためのスタイル */
const STICKY_COLUMN = {
  position: 'sticky',
  left: 0,
  bgcolor: 'background.paper',
  zIndex: 1,
} as const;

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

  return (
    <div className='flex items-center justify-between gap-2'>
      <div className='flex items-center gap-2 min-w-0' style={{ paddingLeft: row.nested ? 24 : 0 }}>
        <Chip label={t(TYPE_LABEL_KEYS[row.type])} size='small' variant='outlined' />
        <div className='min-w-0'>
          <div className='flex items-center gap-1'>
            <span className='break-all'>{row.name}</span>
            {unassigned && (
              <Tooltip title={t('config.common.bulkEdit.unassignedElement')}>
                <WarningAmberRoundedIcon color='warning' fontSize='small' />
              </Tooltip>
            )}
            {row.duplicated && (
              <Tooltip title={t('config.common.bulkEdit.duplicated')}>
                <ContentCopyRoundedIcon color='warning' fontSize='small' />
              </Tooltip>
            )}
          </div>
          {showKeySubtitle && <div className='text-[11px] text-gray-400 break-all'>{row.key}</div>}
        </div>
      </div>
      <Tooltip title={t('config.common.bulkEdit.toggleRow', row.name)}>
        <Checkbox
          size='small'
          checked={totalTabCount > 0 && assignedTabCount === totalTabCount}
          indeterminate={assignedTabCount > 0 && assignedTabCount < totalTabCount}
          onChange={(event) => onToggleRow(event.target.checked)}
          inputProps={{
            'aria-label': t('config.common.bulkEdit.toggleRow', row.name),
          }}
        />
      </Tooltip>
    </div>
  );
}

/** 要素IDが未設定で、割り当ての対象にできない行を描画します */
function MarkerRow({ row, columnCount }: { row: BulkEditMarkerRow; columnCount: number }) {
  return (
    <TableRow>
      <TableCell colSpan={columnCount} sx={{ py: 0.5 }}>
        <div
          className='flex items-center gap-2 text-xs text-gray-500'
          style={{ paddingLeft: row.nested ? 24 : 0 }}
        >
          <InfoOutlineRoundedIcon sx={{ fontSize: 16 }} />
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
    <Alert severity='info'>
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
    return <Alert severity='info'>{t('config.common.bulkEdit.noTabs')}</Alert>;
  }

  if (elementRows.length === 0) {
    return <Alert severity='info'>{t('config.common.bulkEdit.noElements')}</Alert>;
  }

  return (
    <div className='grid gap-4'>
      {unassignedCount > 0 && (
        <Alert severity='warning'>
          {t('config.common.bulkEdit.unassigned', String(unassignedCount))}
        </Alert>
      )}
      {anonymousCount > 0 && <AnonymousNotice count={anonymousCount} />}
      <div className='flex flex-wrap items-center gap-3'>
        <TextField
          size='small'
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder={t('config.common.bulkEdit.searchPlaceholder')}
          sx={{ minWidth: 220 }}
        />
        <TextField
          select
          size='small'
          label={t('config.common.bulkEdit.filterType')}
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value as BulkEditTypeFilter)}
          sx={{ minWidth: 140 }}
        >
          {TYPE_FILTER_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {t(option.labelKey)}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox
              size='small'
              checked={onlyUnassigned}
              onChange={(event) => setOnlyUnassigned(event.target.checked)}
            />
          }
          label={t('config.common.bulkEdit.onlyUnassigned')}
        />
        {isFiltered && (
          <span className='text-xs text-gray-500'>
            {t(
              'config.common.bulkEdit.filteredCount',
              String(visibleElementRows.length),
              String(elementRows.length)
            )}
          </span>
        )}
      </div>
      <div className='max-h-[70vh] overflow-auto border border-gray-200 rounded'>
        <Table size='small' stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...STICKY_COLUMN, zIndex: 3, minWidth: 280 }}>
                {t('config.common.bulkEdit.element')}
              </TableCell>
              {conditions.map((condition, index) => {
                const assignedCount = visibleElementRows.filter((row) =>
                  (assignments[row.assignmentKey] ?? []).includes(condition.id)
                ).length;
                return (
                  <TableCell key={condition.id} align='center' sx={{ minWidth: 120 }}>
                    <div className='grid justify-items-center'>
                      <div className='text-[11px] leading-4 text-gray-400'>
                        {`${t('common.config.sidebar.tab.label')}${index + 1}`}
                      </div>
                      <div className='max-w-32 truncate'>{getTabLabel(condition.tabName)}</div>
                      <Checkbox
                        size='small'
                        disabled={visibleElementRows.length === 0}
                        checked={
                          visibleElementRows.length > 0 &&
                          assignedCount === visibleElementRows.length
                        }
                        indeterminate={
                          assignedCount > 0 && assignedCount < visibleElementRows.length
                        }
                        onChange={(event) =>
                          onToggleColumn({
                            conditionId: condition.id,
                            assigned: event.target.checked,
                          })
                        }
                        inputProps={{
                          'aria-label': t(
                            'config.common.bulkEdit.toggleColumn',
                            getTabLabel(condition.tabName)
                          ),
                        }}
                      />
                    </div>
                  </TableCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={conditions.length + 1} align='center' sx={{ py: 3 }}>
                  <span className='text-sm text-gray-500'>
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
                  <TableRow key={row.id} hover>
                    <TableCell sx={STICKY_COLUMN}>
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
                      const allGroupItemsAssigned =
                        hasGroupChildren &&
                        groupKeys.every((key) => (assignments[key] ?? []).includes(condition.id));
                      const groupToggleTitle = t(
                        allGroupItemsAssigned
                          ? 'config.common.bulkEdit.toggleGroupRemove'
                          : 'config.common.bulkEdit.toggleGroup',
                        row.name,
                        getTabLabel(condition.tabName)
                      );
                      return (
                        <TableCell key={condition.id} align='center' sx={{ py: 0 }}>
                          <div className='inline-flex items-center justify-center'>
                            <Checkbox
                              size='small'
                              checked={assignedTabIds.includes(condition.id)}
                              onChange={(event) =>
                                onToggle({
                                  assignmentKey: row.assignmentKey,
                                  conditionId: condition.id,
                                  assigned: event.target.checked,
                                })
                              }
                              inputProps={{
                                'aria-label': `${row.name} / ${getTabLabel(condition.tabName)}`,
                              }}
                            />
                            {hasGroupChildren && (
                              <Tooltip title={groupToggleTitle}>
                                <IconButton
                                  size='small'
                                  color={allGroupItemsAssigned ? 'primary' : 'default'}
                                  aria-label={groupToggleTitle}
                                  onClick={() =>
                                    onToggleGroup({
                                      groupCode: row.key,
                                      conditionId: condition.id,
                                      assigned: !allGroupItemsAssigned,
                                    })
                                  }
                                >
                                  <PlaylistAddCheckRoundedIcon fontSize='small' />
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
      </div>
      <div>
        <div className='text-sm font-bold'>{t('config.common.bulkEdit.newElement.label')}</div>
        <div className='text-xs text-gray-500'>
          {t('config.common.bulkEdit.newElement.description')}
        </div>
        <RadioGroup
          row
          value={newElementPolicy}
          onChange={(event) => onPolicyChange(event.target.value as NewElementPolicy)}
        >
          <FormControlLabel
            value='show'
            control={<Radio size='small' />}
            label={t('config.common.bulkEdit.newElement.show')}
          />
          <FormControlLabel
            value='hide'
            control={<Radio size='small' />}
            label={t('config.common.bulkEdit.newElement.hide')}
          />
        </RadioGroup>
      </div>
    </div>
  );
}

function BulkEditError({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return <Alert severity='error'>{t('config.error.formLoadFailure', message)}</Alert>;
}

/**
 * アプリのフォームレイアウトを一覧し、要素ごとに表示するタブを割り当てます
 *
 * タブごとの詳細設定と同じ設定情報を、要素を起点として編集するための画面です
 */
export function BulkEdit() {
  return (
    <ErrorBoundary FallbackComponent={({ error }) => <BulkEditError error={error} />}>
      <Suspense fallback={<Skeleton variant='rounded' height={320} />}>
        <BulkEditTable />
      </Suspense>
    </ErrorBoundary>
  );
}
