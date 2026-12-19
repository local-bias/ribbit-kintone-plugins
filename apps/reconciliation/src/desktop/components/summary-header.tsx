import { sanitizeFilename } from '@repo/utils';
import clsx from 'clsx';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  ArrowLeftRight,
  Clock,
  DatabaseBackup,
  Download,
  Filter,
  Loader2,
  RefreshCw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { type FC, useCallback, useState } from 'react';
import { toast } from 'sonner';
import { t } from '@/lib/i18n';
import { getValidCompareFields } from '@/lib/plugin';
import { buildReconciliationCsv, triggerCsvDownload } from '@/lib/reconciliation-csv';
import {
  buildRecordUrl,
  formatDateValueForField,
  saveReconciliationHistory,
} from '@/lib/reconciliation-save';
import {
  currentConditionAtom,
  executedAtAtom,
  filteredRowsAtom,
  hasToleranceOverridesAtom,
  isLoadingAtom,
  loadErrorAtom,
  loadReconciliationDataAtom,
  reconciliationResultAtom,
  showTolerancePanelAtom,
  sourceFieldLabelsAtom,
  sourceLabelAtom,
  sourceQueryConditionAtom,
  targetFieldLabelsAtom,
  targetLabelAtom,
  writebackDialogOpenAtom,
} from '../states';

export const SummaryHeader: FC = () => {
  const condition = useAtomValue(currentConditionAtom);
  const result = useAtomValue(reconciliationResultAtom);
  const filteredRows = useAtomValue(filteredRowsAtom);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const targetLabel = useAtomValue(targetLabelAtom);
  const sourceFieldLabels = useAtomValue(sourceFieldLabelsAtom);
  const targetFieldLabels = useAtomValue(targetFieldLabelsAtom);
  const sourceQuery = useAtomValue(sourceQueryConditionAtom);
  const executedAt = useAtomValue(executedAtAtom);
  const isLoading = useAtomValue(isLoadingAtom);
  const loadError = useAtomValue(loadErrorAtom);
  const hasToleranceOverrides = useAtomValue(hasToleranceOverridesAtom);
  const [showTolerancePanel, setShowTolerancePanel] = useAtom(showTolerancePanelAtom);
  const setWritebackDialogOpen = useSetAtom(writebackDialogOpenAtom);
  const reload = useSetAtom(loadReconciliationDataAtom);

  const [isSavingHistory, setIsSavingHistory] = useState(false);

  const hasCompareFields = condition ? getValidCompareFields(condition).length > 0 : false;
  const canSaveHistory = Boolean(condition?.historySave.enabled && condition.historySave.appId);
  const canWriteback = Boolean(
    condition?.writeback.enabled &&
      (condition.writeback.statusFieldCode ||
        condition.writeback.diffFieldCode ||
        condition.writeback.reconciledAtFieldCode)
  );

  const handleExportCsv = useCallback(() => {
    if (!condition || !result) return;
    if (filteredRows.length === 0) {
      toast.info('出力対象のデータがありません。');
      return;
    }
    const csv = buildReconciliationCsv({
      rows: filteredRows,
      sourceLabel,
      targetLabel,
      sourceDisplayFieldCodes: condition.sourceDisplayFieldCodes,
      targetDisplayFieldCodes: condition.targetDisplayFieldCodes,
      sourceFieldLabels,
      targetFieldLabels,
    });
    const timestamp = formatDateValueForField(result.executedAt).replace(/[: ]/g, '-');
    const safeName = sanitizeFilename(condition.name || 'reconciliation', {
      fallback: 'reconciliation',
    });
    triggerCsvDownload(csv, `${safeName}_${timestamp}.csv`);
    toast.success(`${filteredRows.length.toLocaleString()}件の照合結果をCSV出力しました。`);
  }, [
    condition,
    result,
    filteredRows,
    sourceLabel,
    targetLabel,
    sourceFieldLabels,
    targetFieldLabels,
  ]);

  const handleSaveHistory = useCallback(async () => {
    if (!condition || !result || !canSaveHistory) return;
    setIsSavingHistory(true);
    try {
      const saved = await saveReconciliationHistory({
        condition,
        result,
        sourceLabel,
        targetLabel,
        hasTemporaryToleranceOverride: hasToleranceOverrides,
      });
      const url = buildRecordUrl(saved.appId, saved.recordId);
      toast.success('照合結果を履歴アプリに保存しました。', {
        action: {
          label: 'レコードを開く',
          onClick: () => window.open(url, '_blank', 'noopener,noreferrer'),
        },
      });
    } catch (error) {
      toast.error(
        `履歴の保存に失敗しました: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setIsSavingHistory(false);
    }
  }, [condition, result, canSaveHistory, sourceLabel, targetLabel, hasToleranceOverrides]);

  return (
    <header className='flex flex-col gap-3 pb-4 border-b border-border'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='flex flex-col gap-1.5 min-w-0'>
          <div className='flex flex-wrap items-center gap-2.5'>
            <h1 className='text-lg font-semibold text-foreground tracking-tight'>
              {condition?.name || t('desktop.defaultRuleName')}
            </h1>
            <span className='inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-secondary text-secondary-foreground text-xs font-medium'>
              <span>{sourceLabel}</span>
              <ArrowLeftRight className='w-3.5 h-3.5 text-muted-foreground' aria-hidden='true' />
              <span>{targetLabel}</span>
            </span>
          </div>

          <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground'>
            <span className='inline-flex items-center gap-1 tabular-nums'>
              <Clock className='w-3.5 h-3.5' aria-hidden='true' />
              最終照合: {formatDateValueForField(executedAt)}
            </span>
            {sourceQuery && (
              <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-foreground/80'>
                <Filter className='w-3 h-3' aria-hidden='true' />
                一覧絞り込み適用中
              </span>
            )}
            {condition?.targetQuery.trim() && (
              <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-foreground/80'>
                <Filter className='w-3 h-3' aria-hidden='true' />
                {targetLabel}側クエリ適用中
              </span>
            )}
          </div>
        </div>

        {/* アクションボタン群 */}
        <div className='flex flex-wrap items-center gap-2'>
          <button
            type='button'
            onClick={() => reload()}
            disabled={isLoading}
            className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card text-foreground text-xs font-medium hover:bg-accent transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer'
          >
            <RefreshCw
              className={clsx('w-3.5 h-3.5', isLoading && 'animate-spin')}
              aria-hidden='true'
            />
            <span>{t('desktop.action.refresh')}</span>
          </button>

          {hasCompareFields && (
            <button
              type='button'
              onClick={() => setShowTolerancePanel((v) => !v)}
              aria-expanded={showTolerancePanel}
              className={clsx(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer',
                showTolerancePanel || hasToleranceOverrides
                  ? 'border-primary/50 bg-primary/10 text-primary'
                  : 'border-border bg-card text-foreground hover:bg-accent'
              )}
            >
              <SlidersHorizontal className='w-3.5 h-3.5' aria-hidden='true' />
              <span>{t('desktop.action.tolerance')}</span>
              {hasToleranceOverrides && (
                <span className='px-1.5 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-semibold'>
                  調整中
                </span>
              )}
            </button>
          )}

          <button
            type='button'
            onClick={handleExportCsv}
            disabled={isLoading || Boolean(loadError) || !result || filteredRows.length === 0}
            className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card text-foreground text-xs font-medium hover:bg-accent transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer'
          >
            <Download className='w-3.5 h-3.5' aria-hidden='true' />
            <span>{t('desktop.action.exportCsv')}</span>
          </button>

          {canSaveHistory && (
            <button
              type='button'
              onClick={handleSaveHistory}
              disabled={isLoading || Boolean(loadError) || !result || isSavingHistory}
              className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card text-foreground text-xs font-medium hover:bg-accent transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer'
            >
              {isSavingHistory ? (
                <Loader2 className='w-3.5 h-3.5 animate-spin' aria-hidden='true' />
              ) : (
                <Save className='w-3.5 h-3.5' aria-hidden='true' />
              )}
              <span>{t('desktop.action.saveHistory')}</span>
            </button>
          )}

          {canWriteback && (
            <button
              type='button'
              onClick={() => setWritebackDialogOpen(true)}
              disabled={isLoading || Boolean(loadError) || !result}
              className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer'
            >
              <DatabaseBackup className='w-3.5 h-3.5' aria-hidden='true' />
              <span>{t('desktop.action.writeback')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
