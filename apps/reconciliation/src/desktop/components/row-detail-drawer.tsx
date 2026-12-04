import clsx from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { ExternalLink, X } from 'lucide-react';
import type { FC } from 'react';
import type { RecordRef } from '@/lib/reconciliation-engine';
import { buildRecordUrl } from '@/lib/reconciliation-save';
import {
  currentAppIdAtom,
  currentConditionAtom,
  selectedRowAtom,
  selectedRowIdAtom,
  sourceFieldLabelsAtom,
  sourceLabelAtom,
  targetFieldLabelsAtom,
  targetLabelAtom,
} from '../states';
import { StatusBadge } from './status-badge';

const RecordListCard: FC<{
  title: string;
  appId: string | number | null;
  records: RecordRef[];
  fieldLabels: Record<string, string>;
  compareFieldCodes: string[];
  displayFieldCodes: string[];
}> = ({ title, appId, records, fieldLabels, compareFieldCodes, displayFieldCodes }) => {
  const showCodes = Array.from(new Set([...compareFieldCodes, ...displayFieldCodes])).filter(
    Boolean
  );

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex items-center justify-between'>
        <h4 className='text-xs font-semibold text-foreground'>{title}</h4>
        <span className='text-xs text-muted-foreground tabular-nums'>{records.length}件</span>
      </div>

      {records.length === 0 ? (
        <div className='p-3 rounded-md border border-dashed border-border text-xs text-muted-foreground text-center'>
          該当レコードなし
        </div>
      ) : (
        <div className='flex flex-col gap-2'>
          {records.map((rec) => {
            const url = appId ? buildRecordUrl(appId, rec.id) : null;
            return (
              <div
                key={rec.id}
                className='p-3 rounded-md border border-border bg-muted/25 flex flex-col gap-1.5'
              >
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-xs font-semibold text-foreground tabular-nums'>
                    レコード #{rec.id}
                  </span>
                  {url && (
                    <a
                      href={url}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline'
                    >
                      <span>開く</span>
                      <ExternalLink className='w-3 h-3' aria-hidden='true' />
                    </a>
                  )}
                </div>
                {showCodes.length > 0 && (
                  <dl className='grid grid-cols-1 gap-1 pt-1 border-t border-border/50 text-xs'>
                    {showCodes.map((code) => {
                      const val = rec.compareValues[code] ?? rec.displayValues[code] ?? '';
                      return (
                        <div key={code} className='flex items-baseline justify-between gap-2'>
                          <dt className='text-muted-foreground truncate'>
                            {fieldLabels[code] || code}
                          </dt>
                          <dd className='text-foreground font-medium tabular-nums text-right truncate max-w-[180px]'>
                            {val || '—'}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const RowDetailDrawer: FC = () => {
  const row = useAtomValue(selectedRowAtom);
  const setSelectedRowId = useSetAtom(selectedRowIdAtom);
  const condition = useAtomValue(currentConditionAtom);
  const currentAppId = useAtomValue(currentAppIdAtom);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const targetLabel = useAtomValue(targetLabelAtom);
  const sourceFieldLabels = useAtomValue(sourceFieldLabelsAtom);
  const targetFieldLabels = useAtomValue(targetFieldLabelsAtom);

  if (!row || !condition) {
    return null;
  }

  return (
    <aside
      aria-label='照合結果の詳細'
      className='w-full xl:w-[400px] shrink-0 rounded-lg border border-border bg-card flex flex-col overflow-hidden self-start xl:sticky xl:top-4'
    >
      {/* ヘッダー */}
      <div className='p-4 border-b border-border flex items-start justify-between gap-2 bg-muted/30'>
        <div className='flex flex-col gap-1.5 min-w-0'>
          <StatusBadge status={row.status} sourceLabel={sourceLabel} targetLabel={targetLabel} />
          <h3 className='text-sm font-semibold text-foreground break-all'>
            {row.hasEmptyKey
              ? '(キー未入力レコード)'
              : row.displayKeys.map((k) => `${k.label}: ${k.value || '—'}`).join(' / ')}
          </h3>
        </div>
        <button
          type='button'
          onClick={() => setSelectedRowId(null)}
          aria-label='詳細パネルを閉じる'
          className='p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer shrink-0'
        >
          <X className='w-4 h-4' />
        </button>
      </div>

      {/* コンテンツ */}
      <div className='p-4 flex flex-col gap-5 max-h-[75vh] overflow-y-auto'>
        {/* 比較項目の詳細 */}
        {row.fieldDiffs.length > 0 && (
          <div className='flex flex-col gap-2.5'>
            <h4 className='text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
              比較項目の差異詳細
            </h4>
            {row.fieldDiffs.map((diff) => {
              const isMismatch = diff.status === 'mismatch' || diff.status === 'missing';
              const isTolerance = diff.status === 'within_tolerance';
              return (
                <div
                  key={diff.fieldId}
                  className={clsx(
                    'p-3 rounded-md border flex flex-col gap-2',
                    isMismatch
                      ? 'border-rose-300/80 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20'
                      : isTolerance
                        ? 'border-sky-300/80 bg-sky-50/40 dark:border-sky-800 dark:bg-sky-950/20'
                        : 'border-border bg-muted/20'
                  )}
                >
                  <div className='flex items-center justify-between gap-2'>
                    <span className='text-xs font-semibold text-foreground'>{diff.label}</span>
                    <span className='text-[11px] text-muted-foreground'>
                      許容: {diff.toleranceSummary}
                    </span>
                  </div>

                  <div className='grid grid-cols-2 gap-2 tabular-nums'>
                    <div className='p-2 rounded bg-background border border-border/60'>
                      <div className='text-[10px] text-muted-foreground'>{sourceLabel}</div>
                      <div className='text-sm font-semibold text-foreground break-all'>
                        {diff.compareType === 'number' && diff.sourceNumber !== null
                          ? diff.sourceNumber.toLocaleString()
                          : diff.sourceRaw || '—'}
                      </div>
                    </div>
                    <div className='p-2 rounded bg-background border border-border/60'>
                      <div className='text-[10px] text-muted-foreground'>{targetLabel}</div>
                      <div className='text-sm font-semibold text-foreground break-all'>
                        {diff.compareType === 'number' && diff.targetNumber !== null
                          ? diff.targetNumber.toLocaleString()
                          : diff.targetRaw || '—'}
                      </div>
                    </div>
                  </div>

                  {diff.compareType === 'number' && diff.diffNumber !== null && (
                    <div className='flex items-center justify-between text-xs tabular-nums pt-0.5'>
                      <span className='text-muted-foreground'>
                        差異（{sourceLabel} − {targetLabel}）
                      </span>
                      <span
                        className={clsx(
                          'font-semibold',
                          isMismatch
                            ? 'text-rose-600 dark:text-rose-400'
                            : isTolerance
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        )}
                      >
                        {diff.diffNumber > 0 ? '+' : ''}
                        {diff.diffNumber.toLocaleString()}
                        {diff.diffPercent !== null ? ` (${diff.diffPercent}%)` : ''}
                      </span>
                    </div>
                  )}

                  {diff.compareType === 'date' && diff.diffDays !== null && (
                    <div className='flex items-center justify-between text-xs tabular-nums pt-0.5'>
                      <span className='text-muted-foreground'>日数差</span>
                      <span
                        className={clsx(
                          'font-semibold',
                          isMismatch
                            ? 'text-rose-600 dark:text-rose-400'
                            : isTolerance
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        )}
                      >
                        {diff.diffDays > 0 ? '+' : ''}
                        {diff.diffDays}日
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 該当レコード一覧（自アプリ / 照合先アプリ） */}
        <div className='flex flex-col gap-4'>
          <RecordListCard
            title={`${sourceLabel} の該当レコード`}
            appId={currentAppId}
            records={row.sourceRecords}
            fieldLabels={sourceFieldLabels}
            compareFieldCodes={row.fieldDiffs.map((d) => d.sourceFieldCode)}
            displayFieldCodes={condition.sourceDisplayFieldCodes}
          />
          <RecordListCard
            title={`${targetLabel} の該当レコード`}
            appId={condition.targetAppId}
            records={row.targetRecords}
            fieldLabels={targetFieldLabels}
            compareFieldCodes={row.fieldDiffs.map((d) => d.targetFieldCode)}
            displayFieldCodes={condition.targetDisplayFieldCodes}
          />
        </div>
      </div>
    </aside>
  );
};
