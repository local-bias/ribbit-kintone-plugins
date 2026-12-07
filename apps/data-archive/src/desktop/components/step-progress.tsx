import { Button, ProgressBar, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { Loader2, OctagonX } from 'lucide-react';
import type { ArchiveBuildProgress } from '@/archive-writer';
import { abortActiveOperation, exportProgressAtom } from '../states/wizard';

const PHASE_LABEL: Record<ArchiveBuildProgress['phase'], string> = {
  records: 'レコードを取得中',
  attachments: '添付ファイルをダウンロード・書き込み中',
  sqlite: 'SQLite（records.sqlite）と全文検索索引を生成中',
  metadata: 'スキーマ・定義メタデータを書き込み中',
  finalizing: 'マニフェスト・チェックサムを最終化中',
};

export default function StepProgress() {
  const progress = useAtomValue(exportProgressAtom);

  const appRatio =
    progress && progress.totalApps > 0
      ? Math.min(
          100,
          Math.round(
            ((progress.appIndex + (progress.phase === 'finalizing' ? 0 : 0.5)) /
              progress.totalApps) *
              100
          )
        )
      : 5;

  const detailRatio = (() => {
    if (!progress) return null;
    if (progress.phase === 'records' && progress.recordsExpected && progress.recordsExpected > 0) {
      return Math.min(100, Math.round((progress.recordsFetched / progress.recordsExpected) * 100));
    }
    if (progress.phase === 'attachments' && progress.attachmentsTotal > 0) {
      return Math.min(
        100,
        Math.round((progress.attachmentsDone / progress.attachmentsTotal) * 100)
      );
    }
    return null;
  })();

  const detailLabel = progress
    ? progress.phase === 'records'
      ? `レコード取得: ${progress.recordsFetched.toLocaleString()}${
          progress.recordsExpected !== null
            ? ` / ${progress.recordsExpected.toLocaleString()} 件`
            : ' 件'
        }`
      : `添付ファイル: ${progress.attachmentsDone.toLocaleString()} / ${progress.attachmentsTotal.toLocaleString()} 件`
    : '';

  return (
    <div className='flex flex-col items-center px-2 py-8'>
      <Loader2 className='h-10 w-10 animate-spin text-primary' strokeWidth={1.75} />

      <p className='mt-4 mb-0 text-[14.5px] font-semibold text-fg'>
        {progress ? PHASE_LABEL[progress.phase] : 'アーカイブ作成を準備しています...'}
      </p>

      {progress?.currentAppName && (
        <p className='mt-1 mb-0 text-[12.5px] text-fg-muted tabular-nums'>
          アプリ {Math.min(progress.appIndex + 1, progress.totalApps)} / {progress.totalApps}：
          <span className='font-medium text-fg'>{progress.currentAppName}</span>
        </p>
      )}

      <div className='mt-6 w-full max-w-md'>
        <Stack gap='md'>
          <ProgressBar value={appRatio} label='全体進捗' detail={`${appRatio}%`} />

          {progress && (progress.phase === 'records' || progress.phase === 'attachments') && (
            <ProgressBar
              value={detailRatio ?? 0}
              label={detailLabel}
              detail={detailRatio !== null ? `${detailRatio}%` : undefined}
              tone='success'
              size='sm'
            />
          )}
        </Stack>
      </div>

      <p className='mt-6 mb-0 text-center text-[12px] text-fg-muted'>
        完了するまでブラウザタブを閉じないでください。処理中に中止すると未完了ファイルは破棄されます。
      </p>

      <div className='mt-5'>
        <Button
          variant='destructive-outline'
          size='sm'
          startIcon={<OctagonX className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => abortActiveOperation()}
        >
          処理を中止する
        </Button>
      </div>
    </div>
  );
}
