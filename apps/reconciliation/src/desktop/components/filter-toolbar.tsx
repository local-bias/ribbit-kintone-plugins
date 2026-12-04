import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { ArrowUpDown, Search, X } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import {
  reconciliationResultAtom,
  type SortOrder,
  type StatusFilter,
  searchQueryAtom,
  sortOrderAtom,
  sourceLabelAtom,
  statusFilterAtom,
  targetLabelAtom,
} from '../states';

export const FilterToolbar: FC = () => {
  const result = useAtomValue(reconciliationResultAtom);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const targetLabel = useAtomValue(targetLabelAtom);
  const [statusFilter, setStatusFilter] = useAtom(statusFilterAtom);
  const [searchQuery, setSearchQuery] = useAtom(searchQueryAtom);
  const [sortOrder, setSortOrder] = useAtom(sortOrderAtom);

  if (!result) return null;

  const { counts, totalKeys } = result;

  const tabs: Array<{ key: StatusFilter; label: string; count: number; emphasize?: boolean }> = [
    {
      key: 'discrepancies',
      label: t('desktop.filter.discrepancies'),
      count: counts.discrepancyTotal,
      emphasize: true,
    },
    { key: 'value_mismatch', label: '値不一致', count: counts.valueMismatch },
    { key: 'source_only', label: `${sourceLabel}のみ`, count: counts.sourceOnly },
    { key: 'target_only', label: `${targetLabel}のみ`, count: counts.targetOnly },
    ...(counts.duplicateKey > 0
      ? [{ key: 'duplicate_key' as const, label: 'キー重複', count: counts.duplicateKey }]
      : []),
    ...(counts.withinTolerance > 0
      ? [{ key: 'within_tolerance' as const, label: '許容誤差内', count: counts.withinTolerance }]
      : []),
    { key: 'matched', label: '完全一致', count: counts.matched },
    { key: 'all', label: t('desktop.filter.all'), count: totalKeys },
  ];

  return (
    <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-3'>
      {/* ステータスフィルターチップ */}
      <div
        role='tablist'
        aria-label='ステータスで絞り込み'
        className='flex flex-wrap items-center gap-1.5'
      >
        {tabs.map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type='button'
              role='tab'
              aria-selected={isActive}
              onClick={() => setStatusFilter(tab.key)}
              className={clsx(
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card border border-border text-foreground hover:bg-accent'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={clsx(
                  'px-1.5 py-0.5 rounded text-[11px] tabular-nums',
                  isActive
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : tab.emphasize && tab.count > 0
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-muted text-muted-foreground'
                )}
              >
                {tab.count.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>

      {/* 検索 & ソート */}
      <div className='flex flex-wrap items-center gap-2 shrink-0'>
        <div className='relative flex-1 sm:flex-initial'>
          <Search
            className='w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none'
            aria-hidden='true'
          />
          <input
            type='search'
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('desktop.search.placeholder')}
            aria-label={t('desktop.search.placeholder')}
            className='w-full sm:w-64 pl-8 pr-7 py-1.5 rounded-md border border-input bg-card text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
          />
          {searchQuery && (
            <button
              type='button'
              onClick={() => setSearchQuery('')}
              aria-label='検索をクリア'
              className='absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer'
            >
              <X className='w-3.5 h-3.5' />
            </button>
          )}
        </div>

        <div className='inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-input bg-card text-xs'>
          <ArrowUpDown className='w-3.5 h-3.5 text-muted-foreground shrink-0' aria-hidden='true' />
          <select
            aria-label='並び順'
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as SortOrder)}
            className='bg-transparent text-foreground text-xs focus:outline-none cursor-pointer'
          >
            <option value='diff_desc'>{t('desktop.sort.diffDesc')}</option>
            <option value='status_priority'>{t('desktop.sort.statusPriority')}</option>
            <option value='key_asc'>{t('desktop.sort.keyAsc')}</option>
            <option value='key_desc'>{t('desktop.sort.keyDesc')}</option>
          </select>
        </div>
      </div>
    </div>
  );
};
