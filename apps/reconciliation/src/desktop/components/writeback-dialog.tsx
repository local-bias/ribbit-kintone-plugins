import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { AlertTriangle, DatabaseBackup, Loader2, X } from 'lucide-react';
import { type FC, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  buildWritebackPayloads,
  type WritebackScope,
  writebackReconciliationResults,
} from '@/lib/reconciliation-save';
import {
  currentAppIdAtom,
  currentConditionAtom,
  hasToleranceOverridesAtom,
  loadReconciliationDataAtom,
  reconciliationResultAtom,
  sourceFieldLabelsAtom,
  sourceFormFieldsAtom,
  sourceLabelAtom,
  writebackDialogOpenAtom,
} from '../states';

export const WritebackDialog: FC = () => {
  const [open, setOpen] = useAtom(writebackDialogOpenAtom);
  const condition = useAtomValue(currentConditionAtom);
  const appId = useAtomValue(currentAppIdAtom);
  const result = useAtomValue(reconciliationResultAtom);
  const sourceFormFields = useAtomValue(sourceFormFieldsAtom);
  const sourceFieldLabels = useAtomValue(sourceFieldLabelsAtom);
  const sourceLabel = useAtomValue(sourceLabelAtom);
  const hasToleranceOverrides = useAtomValue(hasToleranceOverridesAtom);
  const reload = useSetAtom(loadReconciliationDataAtom);

  const [scope, setScope] = useState<WritebackScope>('all');
  const [isUpdating, setIsUpdating] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const previewCount = useMemo(() => {
    if (!condition || !result) return 0;
    return buildWritebackPayloads({
      condition,
      rows: result.rows,
      executedAt: result.executedAt,
      scope,
      sourceFormFields,
    }).length;
  }, [condition, result, scope, sourceFormFields]);

  if (!open || !condition || !result || !appId) {
    return null;
  }

  const { writeback } = condition;
  const targetFields: string[] = [];
  if (writeback.statusFieldCode) {
    targetFields.push(
      `ステータス: ${sourceFieldLabels[writeback.statusFieldCode] || writeback.statusFieldCode}`
    );
  }
  if (writeback.diffFieldCode) {
    targetFields.push(
      `差異値: ${sourceFieldLabels[writeback.diffFieldCode] || writeback.diffFieldCode}`
    );
  }
  if (writeback.reconciledAtFieldCode) {
    targetFields.push(
      `照合日時: ${sourceFieldLabels[writeback.reconciledAtFieldCode] || writeback.reconciledAtFieldCode}`
    );
  }

  const handleClose = () => {
    if (isUpdating) return;
    setOpen(false);
  };

  const handleExecute = async () => {
    if (previewCount === 0) {
      toast.info('更新対象のレコードがありません。');
      return;
    }
    const estimatedBatches = Math.max(1, Math.ceil(previewCount / 100));
    setIsUpdating(true);
    setProgress({ done: 0, total: estimatedBatches });
    try {
      const { updatedCount } = await writebackReconciliationResults({
        appId,
        condition,
        rows: result.rows,
        executedAt: result.executedAt,
        scope,
        sourceFormFields,
        onProgress: (p) => setProgress(p),
      });
      toast.success(
        `${sourceLabel}の ${updatedCount.toLocaleString()} 件のレコードを更新しました。`
      );
      setOpen(false);
      void reload();
    } catch (error) {
      toast.error(
        `レコードの書き戻しに失敗しました: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setIsUpdating(false);
      setProgress(null);
    }
  };

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0;

  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-labelledby='reconciliation-writeback-title'
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          handleClose();
        }
      }}
      className='fixed inset-0 z-[10000] flex items-center justify-center p-4'
    >
      <button
        type='button'
        aria-label='ダイアログを閉じる'
        onClick={handleClose}
        className='fixed inset-0 bg-black/50 cursor-default'
      />
      <div className='relative z-10 w-full max-w-lg rounded-xl border border-border bg-card text-card-foreground shadow-xl overflow-hidden'>
        <div className='px-5 py-4 border-b border-border flex items-center justify-between gap-2'>
          <div className='flex items-center gap-2'>
            <DatabaseBackup className='w-4 h-4 text-primary' aria-hidden='true' />
            <h2
              id='reconciliation-writeback-title'
              className='text-sm font-semibold text-foreground'
            >
              {sourceLabel}へ照合結果を書き戻す
            </h2>
          </div>
          <button
            type='button'
            onClick={handleClose}
            disabled={isUpdating}
            aria-label='閉じる'
            className='p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent disabled:opacity-40 cursor-pointer'
          >
            <X className='w-4 h-4' />
          </button>
        </div>

        <div className='p-5 flex flex-col gap-4'>
          <fieldset className='flex flex-col gap-2'>
            <legend className='text-xs font-semibold text-foreground mb-1'>更新対象の範囲</legend>
            <label className='flex items-start gap-2.5 p-3 rounded-lg border border-border hover:bg-accent/40 cursor-pointer'>
              <input
                type='radio'
                name='writeback-scope'
                value='all'
                checked={scope === 'all'}
                disabled={isUpdating}
                onChange={() => setScope('all')}
                className='mt-0.5'
              />
              <div className='flex flex-col gap-0.5'>
                <span className='text-xs font-medium text-foreground'>
                  すべての照合対象レコード（一致・許容誤差内・不一致を含む）
                </span>
                <span className='text-[11px] text-muted-foreground'>
                  一致したレコードにも「{writeback.labelMatched}」等のステータスを反映します。
                </span>
              </div>
            </label>

            <label className='flex items-start gap-2.5 p-3 rounded-lg border border-border hover:bg-accent/40 cursor-pointer'>
              <input
                type='radio'
                name='writeback-scope'
                value='discrepancies_only'
                checked={scope === 'discrepancies_only'}
                disabled={isUpdating}
                onChange={() => setScope('discrepancies_only')}
                className='mt-0.5'
              />
              <div className='flex flex-col gap-0.5'>
                <span className='text-xs font-medium text-foreground'>
                  不一致レコードのみ（値不一致・照合先なし・重複）
                </span>
                <span className='text-[11px] text-muted-foreground'>
                  要確認のレコードだけに絞り込んでステータスを反映します。
                </span>
              </div>
            </label>
          </fieldset>

          <div className='p-3 rounded-lg bg-muted/50 border border-border text-xs flex flex-col gap-1.5'>
            <div className='flex items-center justify-between'>
              <span className='text-muted-foreground'>更新予定レコード数</span>
              <span className='font-semibold text-foreground tabular-nums'>
                {previewCount.toLocaleString()} 件
              </span>
            </div>
            <div className='text-muted-foreground'>
              書き込みフィールド: {targetFields.join(' / ')}
            </div>
          </div>

          {hasToleranceOverrides && (
            <div className='flex items-start gap-2 text-xs text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-lg p-3'>
              <AlertTriangle className='w-4 h-4 shrink-0 mt-0.5' aria-hidden='true' />
              <span>
                現在、画面上で許容誤差を一時調整しています。一時調整後の判定結果がレコードへ書き込まれます。
              </span>
            </div>
          )}

          <div className='flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-3'>
            <AlertTriangle className='w-4 h-4 shrink-0 mt-0.5' aria-hidden='true' />
            <span>
              対象レコードの指定フィールドを一括上書きします。実行前に内容をご確認ください。
            </span>
          </div>

          {isUpdating && progress && (
            <div className='flex flex-col gap-1.5'>
              <div className='flex justify-between text-xs text-muted-foreground tabular-nums'>
                <span>レコードを更新中...</span>
                <span>
                  バッチ {progress.done.toLocaleString()} / {progress.total.toLocaleString()} (
                  {progressPct}%)
                </span>
              </div>
              <div className='h-2 w-full rounded-full bg-muted overflow-hidden'>
                <div
                  className='h-full bg-primary transition-all duration-200'
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className='px-5 py-3.5 border-t border-border bg-muted/30 flex items-center justify-end gap-2'>
          <button
            type='button'
            onClick={handleClose}
            disabled={isUpdating}
            className='px-3.5 py-1.5 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40 cursor-pointer'
          >
            キャンセル
          </button>
          <button
            type='button'
            onClick={handleExecute}
            disabled={isUpdating || previewCount === 0}
            className='inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-40 cursor-pointer'
          >
            {isUpdating && <Loader2 className='w-3.5 h-3.5 animate-spin' aria-hidden='true' />}
            <span>{previewCount.toLocaleString()}件を更新する</span>
          </button>
        </div>
      </div>
    </div>
  );
};
