import clsx from 'clsx';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { CheckCircle2, ChevronLeft, ChevronRight, Eye, Inbox } from 'lucide-react';
import { type FC, useDeferredValue } from 'react';
import type { FieldDiffResult, ReconciliationRow } from '@/lib/reconciliation-engine';
import {
  currentConditionAtom,
  currentPageAtom,
  filteredRowsAtom,
  reconciliationResultAtom,
  searchQueryAtom,
  selectedRowIdAtom,
  sourceFieldLabelsAtom,
  sourceLabelAtom,
  statusFilterAtom,
  targetFieldLabelsAtom,
  targetLabelAtom,
} from '../states';
import { StatusBadge } from './status-badge';

const PAGE_SIZE = 100;

const formatNumeric = (val: number | null, fallback: string): string => {
  if (val !== null) return val.toLocaleString();
  return fallback || '—';
};

const DiffCell: FC<{ diff: FieldDiffResult; sourceLabel: string; targetLabel: string }> = ({
  diff,
  sourceLabel,
  targetLabel,
}) => {
  const isMismatch = diff.status === 'mismatch' || diff.status === 'missing';
  const isTolerance = diff.status === 'within_tolerance';

  let deltaText: string | null = null;
  if (diff.compareType === 'number' && diff.diffNumber !== null && diff.diffNumber !== 0) {
    const sign = diff.diffNumber > 0 ? '+' : '';
    deltaText = `${sign}${diff.diffNumber.toLocaleString()}`;
    if (diff.diffPercent !== null && diff.diffPercent > 0) {
      deltaText += ` (${diff.diffPercent}%)`;
    }
  } else if (diff.compareType === 'date' && diff.diffDays !== null && diff.diffDays !== 0) {
    const sign = diff.diffDays > 0 ? '+' : '';
    deltaText = `${sign}${diff.diffDays}日`;
  } else if (diff.compareType === 'text' && isMismatch) {
    deltaText = '不一致';
  } else if (diff.compareType === 'text' && isTolerance) {
    deltaText = '表記ゆれ';
  } else if (isMismatch) {
    deltaText = '不一致';
  }

  const srcText =
    diff.compareType === 'number'
      ? formatNumeric(diff.sourceNumber, diff.sourceRaw)
      : diff.sourceRaw || '—';
  const tgtText =
    diff.compareType === 'number'
      ? formatNumeric(diff.targetNumber, diff.targetRaw)
      : diff.targetRaw || '—';

  return (
    <div className='flex flex-col gap-0.5 tabular-nums min-w-[140px]'>
      <div className='flex items-baseline justify-between gap-2 text-xs'>
        <span className='text-[10px] text-muted-foreground truncate max-w-[60px]'>
          {sourceLabel}
        </span>
        <span className='font-medium text-foreground truncate max-w-[140px]' title={srcText}>
          {srcText}
        </span>
      </div>
      <div className='flex items-baseline justify-between gap-2 text-xs'>
        <span className='text-[10px] text-muted-foreground truncate max-w-[60px]'>
          {targetLabel}
        </span>
        <span className='text-muted-foreground truncate max-w-[140px]' title={tgtText}>
          {tgtText}
        </span>
      </div>
      {deltaText && (
        <div className='flex justify-end mt-0.5'>
          <span
            className={clsx(
              'inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold',
              isMismatch
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                : 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
            )}
          >
            差 {deltaText}
          </span>
        </div>
      )}
    </div>
  );
};

const getAuxiliaryPreview = (
  row: ReconciliationRow,
  sourceDisplayFieldCodes: string[],
  targetDisplayFieldCodes: string[],
  sourceLabels: Record<string, string>,
  targetLabels: Record<string, string>
): string => {
  const parts: string[] = [];
  for (const code of sourceDisplayFieldCodes) {
    if (!code) continue;
    const val = row.sourceRecords
      .map((r) => r.displayValues[code])
      .filter(Boolean)
      .slice(0, 2)
      .join(', ');
    if (val) {
      parts.push(`${sourceLabels[code] || code}: ${val}`);
    }
  }
  if (parts.length === 0) {
    for (const code of targetDisplayFieldCodes) {
      if (!code) continue;
      const val = row.targetRecords
        .map((r) => r.displayValues[code])
        .filter(Boolean)
        .slice(0, 2)
        .join(', ');
      if (val) {
        parts.push(`${targetLabels[code] || code}: ${val}`);
      }
    }
  }
  return parts.join(' / ');
};

export const DiscrepancyTable: FC = () => {
  const condition = useAtomValue(currentConditionAtom);
  const result = useAtomValue(reconciliationResultAtom);
  const rawFilteredRows = useAtomValue(filteredRowsAtom);
  const filteredRows = useDeferredValue(rawFilteredRows);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const targetLabel = useAtomValue(targetLabelAtom);
  const sourceFieldLabels = useAtomValue(sourceFieldLabelsAtom);
  const targetFieldLabels = useAtomValue(targetFieldLabelsAtom);
  const [statusFilter, setStatusFilter] = useAtom(statusFilterAtom);
  const searchQuery = useAtomValue(searchQueryAtom);
  const [selectedRowId, setSelectedRowId] = useAtom(selectedRowIdAtom);
  const setSearchQuery = useSetAtom(searchQueryAtom);

  const [page, setPage] = useAtom(currentPageAtom);

  if (!result || !condition) return null;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredRows.slice(startIdx, startIdx + PAGE_SIZE);

  // エンプティステート
  if (filteredRows.length === 0) {
    const isAllMatchedSuccess =
      statusFilter === 'discrepancies' &&
      !searchQuery.trim() &&
      result.totalKeys > 0 &&
      result.counts.discrepancyTotal === 0;

    return (
      <div className='p-10 rounded-lg border border-border bg-card flex flex-col items-center justify-center text-center gap-3'>
        {isAllMatchedSuccess ? (
          <>
            <div className='w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center'>
              <CheckCircle2 className='w-6 h-6 text-emerald-600 dark:text-emerald-400' />
            </div>
            <div className='space-y-1'>
              <h2 className='text-base font-semibold text-foreground'>不一致データはありません</h2>
              <p className='text-xs text-muted-foreground max-w-md'>
                全 {result.totalKeys.toLocaleString()}{' '}
                件の照合キーが一致（または許容誤差内）しています。
              </p>
            </div>
            <button
              type='button'
              onClick={() => setStatusFilter('all')}
              className='mt-1 px-3 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-accent transition-colors cursor-pointer'
            >
              すべてのデータを表示する
            </button>
          </>
        ) : (
          <>
            <div className='w-11 h-11 rounded-full bg-muted flex items-center justify-center'>
              <Inbox className='w-5 h-5 text-muted-foreground' />
            </div>
            <div className='space-y-1'>
              <h2 className='text-sm font-semibold text-foreground'>該当するデータがありません</h2>
              <p className='text-xs text-muted-foreground'>
                絞り込み条件や検索キーワードを変更してお試しください。
              </p>
            </div>
            {(searchQuery.trim() || statusFilter !== 'all') && (
              <button
                type='button'
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                className='mt-1 px-3 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-accent transition-colors cursor-pointer'
              >
                フィルターを解除して全件表示
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  const compareColumns = result.fieldSummaries;

  return (
    <div className='rounded-lg border border-border bg-card overflow-hidden flex flex-col'>
      <div className='overflow-x-auto'>
        <table className='w-full border-collapse text-left'>
          <thead>
            <tr className='border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider'>
              <th scope='col' className='py-2.5 px-3 whitespace-nowrap'>
                ステータス
              </th>
              <th scope='col' className='py-2.5 px-3 min-w-[180px]'>
                照合キー
              </th>
              {compareColumns.map((col) => (
                <th key={col.fieldId} scope='col' className='py-2.5 px-3 whitespace-nowrap'>
                  {col.label}
                </th>
              ))}
              <th scope='col' className='py-2.5 px-3 whitespace-nowrap text-right'>
                件数 ({sourceLabel}⇄{targetLabel})
              </th>
              <th scope='col' className='py-2.5 px-3 whitespace-nowrap text-right'>
                詳細
              </th>
            </tr>
          </thead>
          <tbody className='divide-y divide-border'>
            {pageRows.map((row) => {
              const isSelected = selectedRowId === row.rowId;
              const auxPreview = getAuxiliaryPreview(
                row,
                condition.sourceDisplayFieldCodes,
                condition.targetDisplayFieldCodes,
                sourceFieldLabels,
                targetFieldLabels
              );

              return (
                <tr
                  key={row.rowId}
                  onClick={() => setSelectedRowId(isSelected ? null : row.rowId)}
                  className={clsx(
                    'transition-colors cursor-pointer',
                    isSelected ? 'bg-primary/8' : 'hover:bg-accent/50'
                  )}
                >
                  <td className='py-2.5 px-3 align-top'>
                    <StatusBadge
                      status={row.status}
                      sourceLabel={sourceLabel}
                      targetLabel={targetLabel}
                    />
                  </td>

                  <td className='py-2.5 px-3 align-top'>
                    <div className='flex flex-col gap-0.5'>
                      {row.hasEmptyKey ? (
                        <span className='text-xs font-medium text-amber-700 dark:text-amber-400 italic'>
                          (キー未入力)
                        </span>
                      ) : (
                        <div className='flex flex-wrap items-center gap-1.5'>
                          {row.displayKeys.map((k, idx) => (
                            <span
                              key={`${k.sourceFieldCode}:${k.targetFieldCode}:${k.label}`}
                              className='text-sm font-semibold text-foreground'
                            >
                              {row.displayKeys.length > 1 && (
                                <span className='text-[11px] font-normal text-muted-foreground mr-1'>
                                  {k.label}:
                                </span>
                              )}
                              {k.value || '—'}
                              {idx < row.displayKeys.length - 1 && (
                                <span className='text-muted-foreground mx-1'>/</span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                      {auxPreview && (
                        <div
                          className='text-xs text-muted-foreground truncate max-w-[280px]'
                          title={auxPreview}
                        >
                          {auxPreview}
                        </div>
                      )}
                    </div>
                  </td>

                  {row.fieldDiffs.map((diff) => (
                    <td key={diff.fieldId} className='py-2.5 px-3 align-top'>
                      <DiffCell diff={diff} sourceLabel={sourceLabel} targetLabel={targetLabel} />
                    </td>
                  ))}

                  <td className='py-2.5 px-3 align-top text-right tabular-nums whitespace-nowrap'>
                    <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-xs text-foreground font-medium'>
                      <span>{row.sourceRecords.length}</span>
                      <span className='text-muted-foreground'>⇄</span>
                      <span>{row.targetRecords.length}</span>
                    </span>
                  </td>

                  <td className='py-2.5 px-3 align-top text-right whitespace-nowrap'>
                    <button
                      type='button'
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRowId(isSelected ? null : row.rowId);
                      }}
                      aria-label='差異の詳細を表示'
                      className={clsx(
                        'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'text-primary hover:bg-primary/10'
                      )}
                    >
                      <Eye className='w-3.5 h-3.5' aria-hidden='true' />
                      <span>詳細</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* フッター・ページネーション */}
      <div className='px-4 py-2.5 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums'>
        <div>
          {filteredRows.length.toLocaleString()}件中 {(startIdx + 1).toLocaleString()}〜
          {Math.min(startIdx + PAGE_SIZE, filteredRows.length).toLocaleString()}件を表示
        </div>
        {totalPages > 1 && (
          <div className='flex items-center gap-1.5'>
            <button
              type='button'
              disabled={safePage <= 1}
              onClick={() => setPage(Math.max(1, safePage - 1))}
              className='inline-flex items-center gap-0.5 px-2 py-1 rounded border border-border bg-card text-foreground disabled:opacity-40 hover:bg-accent cursor-pointer'
            >
              <ChevronLeft className='w-3.5 h-3.5' />
              前へ
            </button>
            <span className='px-2 text-foreground font-medium'>
              {safePage} / {totalPages}
            </span>
            <button
              type='button'
              disabled={safePage >= totalPages}
              onClick={() => setPage(Math.min(totalPages, safePage + 1))}
              className='inline-flex items-center gap-0.5 px-2 py-1 rounded border border-border bg-card text-foreground disabled:opacity-40 hover:bg-accent cursor-pointer'
            >
              次へ
              <ChevronRight className='w-3.5 h-3.5' />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
