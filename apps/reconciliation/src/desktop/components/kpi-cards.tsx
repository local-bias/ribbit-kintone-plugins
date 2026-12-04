import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { AlertCircle, CheckCircle2, Layers, Scale } from 'lucide-react';
import { type FC, useState } from 'react';
import {
  reconciliationResultAtom,
  type StatusFilter,
  sourceLabelAtom,
  statusFilterAtom,
  targetLabelAtom,
} from '../states';

const formatSignedNumber = (val: number | null): string => {
  if (val === null) return '-';
  if (val === 0) return '0';
  return `${val > 0 ? '+' : ''}${val.toLocaleString()}`;
};

export const KpiCards: FC = () => {
  const result = useAtomValue(reconciliationResultAtom);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const targetLabel = useAtomValue(targetLabelAtom);
  const [statusFilter, setStatusFilter] = useAtom(statusFilterAtom);
  const [selectedSummaryIndex, setSelectedSummaryIndex] = useState(0);

  if (!result) return null;

  const { counts, totalKeys, matchRate, fieldSummaries, sourceRecordCount, targetRecordCount } =
    result;
  const numericSummaries = fieldSummaries.filter((s) => s.compareType === 'number');
  const activeSummary = numericSummaries[selectedSummaryIndex] ?? numericSummaries[0] ?? null;

  const segments: Array<{
    key: StatusFilter;
    label: string;
    count: number;
    colorClass: string;
    dotClass: string;
  }> = [
    {
      key: 'value_mismatch',
      label: '値不一致',
      count: counts.valueMismatch,
      colorClass: 'bg-rose-500 hover:bg-rose-600',
      dotClass: 'bg-rose-500',
    },
    {
      key: 'source_only',
      label: `${sourceLabel}のみ`,
      count: counts.sourceOnly,
      colorClass: 'bg-amber-500 hover:bg-amber-600',
      dotClass: 'bg-amber-500',
    },
    {
      key: 'target_only',
      label: `${targetLabel}のみ`,
      count: counts.targetOnly,
      colorClass: 'bg-violet-500 hover:bg-violet-600',
      dotClass: 'bg-violet-500',
    },
    {
      key: 'duplicate_key',
      label: 'キー重複',
      count: counts.duplicateKey,
      colorClass: 'bg-orange-500 hover:bg-orange-600',
      dotClass: 'bg-orange-500',
    },
    {
      key: 'within_tolerance',
      label: '許容誤差内',
      count: counts.withinTolerance,
      colorClass: 'bg-sky-500 hover:bg-sky-600',
      dotClass: 'bg-sky-500',
    },
    {
      key: 'matched',
      label: '完全一致',
      count: counts.matched,
      colorClass: 'bg-emerald-500 hover:bg-emerald-600',
      dotClass: 'bg-emerald-500',
    },
  ];

  const hasDiscrepancies = counts.discrepancyTotal > 0;

  return (
    <section aria-label='照合サマリー' className='flex flex-col gap-3'>
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'>
        {/* 1. 要確認（不一致件数） */}
        <button
          type='button'
          onClick={() => setStatusFilter('discrepancies')}
          className={clsx(
            'text-left p-4 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
            statusFilter === 'discrepancies'
              ? 'border-rose-400/70 bg-card ring-1 ring-rose-400/30'
              : 'border-border bg-card hover:bg-accent/40'
          )}
        >
          <div className='flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground'>
            <span>要確認（不一致データ）</span>
            <AlertCircle
              className={clsx('w-4 h-4', hasDiscrepancies ? 'text-rose-500' : 'text-emerald-500')}
              aria-hidden='true'
            />
          </div>
          <div className='mt-2 flex items-baseline gap-1.5 tabular-nums'>
            <span
              className={clsx(
                'text-2xl font-bold tracking-tight',
                hasDiscrepancies
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              )}
            >
              {counts.discrepancyTotal.toLocaleString()}
            </span>
            <span className='text-xs text-muted-foreground'>
              件 / {totalKeys.toLocaleString()}キー
            </span>
          </div>
          <div className='mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums'>
            <span>値不一致 {counts.valueMismatch}</span>
            <span>
              {sourceLabel}のみ {counts.sourceOnly}
            </span>
            <span>
              {targetLabel}のみ {counts.targetOnly}
            </span>
            {counts.duplicateKey > 0 && <span>重複 {counts.duplicateKey}</span>}
          </div>
        </button>

        {/* 2. 一致率 */}
        <div className='p-4 rounded-lg border border-border bg-card'>
          <div className='flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground'>
            <span>一致率（許容誤差内を含む）</span>
            <CheckCircle2 className='w-4 h-4 text-emerald-500' aria-hidden='true' />
          </div>
          <div className='mt-2 flex items-baseline gap-1.5 tabular-nums'>
            <span className='text-2xl font-bold tracking-tight text-foreground'>
              {matchRate.toFixed(1)}%
            </span>
            <span className='text-xs text-muted-foreground'>
              ({(counts.matched + counts.withinTolerance).toLocaleString()} /{' '}
              {totalKeys.toLocaleString()})
            </span>
          </div>
          <div className='mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums'>
            <span>完全一致 {counts.matched.toLocaleString()}件</span>
            {counts.withinTolerance > 0 && (
              <span className='text-sky-600 dark:text-sky-400 font-medium'>
                許容誤差内 {counts.withinTolerance.toLocaleString()}件
              </span>
            )}
          </div>
        </div>

        {/* 3. 主な数値差異サマリー */}
        <div className='p-4 rounded-lg border border-border bg-card'>
          <div className='flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground'>
            <span className='truncate'>
              {activeSummary ? `数値差異（${activeSummary.label}）` : '比較項目サマリー'}
            </span>
            {numericSummaries.length > 1 ? (
              <select
                aria-label='数値サマリー対象項目を選択'
                value={selectedSummaryIndex}
                onChange={(e) => setSelectedSummaryIndex(Number(e.target.value))}
                className='text-[11px] bg-muted text-foreground rounded px-1.5 py-0.5 border border-border'
              >
                {numericSummaries.map((s, idx) => (
                  <option key={s.fieldId} value={idx}>
                    {s.label}
                  </option>
                ))}
              </select>
            ) : (
              <Scale className='w-4 h-4 text-muted-foreground shrink-0' aria-hidden='true' />
            )}
          </div>

          {activeSummary ? (
            <>
              <div className='mt-2 flex items-baseline gap-1.5 tabular-nums'>
                <span
                  className={clsx(
                    'text-2xl font-bold tracking-tight',
                    activeSummary.netDiffTotal === 0
                      ? 'text-foreground'
                      : 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {formatSignedNumber(activeSummary.netDiffTotal)}
                </span>
                <span className='text-[11px] text-muted-foreground'>純差異</span>
              </div>
              <div className='mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums'>
                <span>
                  {sourceLabel}: {activeSummary.sourceTotal?.toLocaleString() ?? '-'}
                </span>
                <span>
                  {targetLabel}: {activeSummary.targetTotal?.toLocaleString() ?? '-'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className='mt-2 text-lg font-semibold text-foreground tabular-nums'>
                {fieldSummaries.length > 0 ? `${fieldSummaries.length}項目を比較` : '存在チェック'}
              </div>
              <p className='mt-1.5 text-[11px] text-muted-foreground'>
                {fieldSummaries.length > 0
                  ? '日付・テキスト項目の差異をチェック中'
                  : 'キーの一致・片側のみを検出中'}
              </p>
            </>
          )}
        </div>

        {/* 4. 照合対象レコード件数 */}
        <div className='p-4 rounded-lg border border-border bg-card'>
          <div className='flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground'>
            <span>照合対象レコード</span>
            <Layers className='w-4 h-4 text-muted-foreground' aria-hidden='true' />
          </div>
          <div className='mt-2 flex items-baseline gap-2 tabular-nums'>
            <span className='text-2xl font-bold tracking-tight text-foreground'>
              {sourceRecordCount.toLocaleString()}
            </span>
            <span className='text-xs text-muted-foreground'>⇄</span>
            <span className='text-2xl font-bold tracking-tight text-foreground'>
              {targetRecordCount.toLocaleString()}
            </span>
          </div>
          <div className='mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground'>
            <span>
              {sourceLabel} {sourceRecordCount.toLocaleString()}件
            </span>
            <span>
              {targetLabel} {targetRecordCount.toLocaleString()}件
            </span>
          </div>
        </div>
      </div>

      {/* クリック可能なステータス構成比バー */}
      {totalKeys > 0 && (
        <div className='p-3 rounded-lg border border-border bg-card flex flex-col gap-2'>
          <div className='flex h-2.5 w-full overflow-hidden rounded-full bg-muted'>
            {segments.map((seg) => {
              if (seg.count === 0) return null;
              const widthPct = (seg.count / totalKeys) * 100;
              return (
                <button
                  key={seg.key}
                  type='button'
                  onClick={() => setStatusFilter(seg.key)}
                  title={`${seg.label}: ${seg.count.toLocaleString()}件 (${widthPct.toFixed(1)}%)`}
                  aria-label={`${seg.label}で絞り込む（${seg.count}件）`}
                  style={{ width: `${widthPct}%` }}
                  className={clsx(
                    'h-full transition-opacity cursor-pointer focus-visible:outline-none',
                    seg.colorClass,
                    statusFilter !== 'all' &&
                      statusFilter !== seg.key &&
                      !(
                        statusFilter === 'discrepancies' &&
                        seg.key !== 'matched' &&
                        seg.key !== 'within_tolerance'
                      )
                      ? 'opacity-35'
                      : 'opacity-100'
                  )}
                />
              );
            })}
          </div>
          <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground'>
            {segments
              .filter((s) => s.count > 0)
              .map((seg) => (
                <button
                  key={seg.key}
                  type='button'
                  onClick={() => setStatusFilter(seg.key)}
                  className={clsx(
                    'inline-flex items-center gap-1.5 hover:text-foreground transition-colors cursor-pointer tabular-nums',
                    statusFilter === seg.key && 'text-foreground font-semibold'
                  )}
                >
                  <span className={clsx('w-2 h-2 rounded-full', seg.dotClass)} aria-hidden='true' />
                  <span>{seg.label}</span>
                  <span className='font-medium text-foreground'>{seg.count.toLocaleString()}</span>
                </button>
              ))}
          </div>
        </div>
      )}
    </section>
  );
};
