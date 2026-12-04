import { useAtomValue, useSetAtom } from 'jotai';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import type { FC } from 'react';
import {
  isLoadingAtom,
  loadErrorAtom,
  loadingProgressAtom,
  loadReconciliationDataAtom,
  sourceLabelAtom,
  targetLabelAtom,
} from '../states';
import { DiscrepancyTable } from './discrepancy-table';
import { FilterToolbar } from './filter-toolbar';
import { KpiCards } from './kpi-cards';
import { RowDetailDrawer } from './row-detail-drawer';
import { SummaryHeader } from './summary-header';
import { TolerancePanel } from './tolerance-panel';
import { WritebackDialog } from './writeback-dialog';

const LoadingView: FC = () => {
  const progress = useAtomValue(loadingProgressAtom);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const targetLabel = useAtomValue(targetLabelAtom);

  return (
    <div className='p-6 rounded-lg border border-border bg-card flex flex-col items-center justify-center gap-4 min-h-[320px]'>
      <Loader2 className='w-7 h-7 text-primary animate-spin' aria-hidden='true' />
      <div className='text-center space-y-1'>
        <p className='text-sm font-medium text-foreground'>
          2つのアプリからデータを取得・照合中...
        </p>
        <p className='text-xs text-muted-foreground tabular-nums'>
          {sourceLabel}: {progress.sourceCount.toLocaleString()}件 ⇄ {targetLabel}:{' '}
          {progress.targetCount.toLocaleString()}件
        </p>
      </div>
    </div>
  );
};

const ErrorView: FC<{ message: string }> = ({ message }) => {
  const reload = useSetAtom(loadReconciliationDataAtom);

  return (
    <div className='p-8 rounded-lg border border-destructive/40 bg-card flex flex-col items-center justify-center text-center gap-3 min-h-[260px]'>
      <div className='w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center'>
        <AlertTriangle className='w-5 h-5 text-destructive' aria-hidden='true' />
      </div>
      <div className='space-y-1 max-w-lg'>
        <h2 className='text-sm font-semibold text-foreground'>
          照合データの読み込みに失敗しました
        </h2>
        <p className='text-xs text-muted-foreground break-words'>{message}</p>
      </div>
      <button
        type='button'
        onClick={() => reload()}
        className='inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-accent cursor-pointer'
      >
        <RefreshCw className='w-3.5 h-3.5' aria-hidden='true' />
        再試行する
      </button>
    </div>
  );
};

export const ReconciliationDashboard: FC = () => {
  const isLoading = useAtomValue(isLoadingAtom);
  const loadError = useAtomValue(loadErrorAtom);

  return (
    <div className='min-h-[calc(100vh-140px)] bg-muted/30 text-foreground p-4 sm:p-6'>
      <div className='max-w-[1440px] mx-auto flex flex-col gap-4'>
        <SummaryHeader />

        {isLoading ? (
          <LoadingView />
        ) : loadError ? (
          <ErrorView message={loadError} />
        ) : (
          <>
            <TolerancePanel />
            <KpiCards />
            <FilterToolbar />
            <div className='flex flex-col xl:flex-row items-stretch xl:items-start gap-4'>
              <div className='flex-1 min-w-0'>
                <DiscrepancyTable />
              </div>
              <RowDetailDrawer />
            </div>
          </>
        )}
      </div>

      <WritebackDialog />
    </div>
  );
};
