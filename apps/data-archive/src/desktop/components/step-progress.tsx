import { Button, ProgressBar, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { Loader2, OctagonX } from 'lucide-react';
import type { ArchiveBuildProgress } from '@/archive-writer';
import { abortActiveOperation, archivePlanAtom, exportProgressAtom } from '../states/wizard';

const PHASE_LABEL: Record<ArchiveBuildProgress['phase'], string> = {
  records: 'レコードを取得中',
  attachments: '添付ファイルをダウンロード・書き込み中',
  sqlite: 'SQLite（records.sqlite）と全文検索索引を生成中',
  metadata: 'スキーマ・定義メタデータを書き込み中',
  finalizing: 'マニフェスト・チェックサムを最終化中',
};

export interface StepProgressDetailBar {
  label: string;
  detail: string;
  value: number;
  indeterminate: boolean;
}

export interface StepProgressView {
  phaseLabel: string;
  appPrefix: string;
  appName: string | null;
  appTitle: string;
  overallRatio: number;
  detailBar: StepProgressDetailBar;
}

export function deriveStepProgressView(
  progress: ArchiveBuildProgress | null,
  plannedAppCount: number
): StepProgressView {
  if (!progress) {
    const appPrefix =
      plannedAppCount > 0
        ? `対象アプリ ${plannedAppCount} 件を準備しています...`
        : 'アーカイブ構成を準備しています...';
    return {
      phaseLabel: 'アーカイブ作成を準備しています...',
      appPrefix,
      appName: null,
      appTitle: appPrefix,
      overallRatio: 5,
      detailBar: {
        label: '保存先と処理環境を初期化中',
        detail: '準備中',
        value: 0,
        indeterminate: true,
      },
    };
  }

  const overallRatio =
    progress.totalApps > 0
      ? Math.min(
          100,
          Math.round(
            ((progress.appIndex + (progress.phase === 'finalizing' ? 0 : 0.5)) /
              progress.totalApps) *
              100
          )
        )
      : 5;

  const isFinalizing = progress.phase === 'finalizing';
  const hasCurrentApp =
    !isFinalizing && progress.currentAppName.length > 0 && progress.totalApps > 0;
  const appPrefix = isFinalizing
    ? progress.totalApps > 0
      ? `全 ${progress.totalApps} アプリのデータ処理が完了しました`
      : '最終ファイルを書き出しています...'
    : progress.totalApps > 0
      ? hasCurrentApp
        ? `アプリ ${Math.min(progress.appIndex + 1, progress.totalApps)} / ${progress.totalApps}：`
        : `アプリ ${Math.min(progress.appIndex + 1, progress.totalApps)} / ${progress.totalApps} を処理中`
      : 'データを処理しています...';
  const appName = hasCurrentApp ? progress.currentAppName : null;
  const appTitle = appName ? `${appPrefix}${appName}` : appPrefix;

  let detailBar: StepProgressDetailBar;
  switch (progress.phase) {
    case 'records': {
      const label = `レコード取得: ${progress.recordsFetched.toLocaleString()}${
        progress.recordsExpected !== null
          ? ` / ${progress.recordsExpected.toLocaleString()} 件`
          : ' 件'
      }`;
      if (progress.recordsExpected === null) {
        detailBar = { label, detail: '取得中', value: 0, indeterminate: true };
      } else {
        const ratio =
          progress.recordsExpected > 0
            ? Math.min(100, Math.round((progress.recordsFetched / progress.recordsExpected) * 100))
            : 100;
        detailBar = { label, detail: `${ratio}%`, value: ratio, indeterminate: false };
      }
      break;
    }
    case 'attachments': {
      const label = `添付ファイル: ${progress.attachmentsDone.toLocaleString()} / ${progress.attachmentsTotal.toLocaleString()} 件`;
      const ratio =
        progress.attachmentsTotal > 0
          ? Math.min(100, Math.round((progress.attachmentsDone / progress.attachmentsTotal) * 100))
          : 100;
      detailBar = { label, detail: `${ratio}%`, value: ratio, indeterminate: false };
      break;
    }
    case 'sqlite': {
      detailBar = {
        label: `SQLite データベースを構築中（${progress.recordsFetched.toLocaleString()} 件）`,
        detail: '処理中',
        value: 0,
        indeterminate: true,
      };
      break;
    }
    case 'metadata': {
      detailBar = {
        label: 'スキーマ・定義メタデータを出力中',
        detail: '処理中',
        value: 0,
        indeterminate: true,
      };
      break;
    }
    case 'finalizing': {
      detailBar = {
        label: 'マニフェスト・チェックサムを生成中',
        detail: '仕上げ中',
        value: 0,
        indeterminate: true,
      };
      break;
    }
  }

  return {
    phaseLabel: PHASE_LABEL[progress.phase],
    appPrefix,
    appName,
    appTitle,
    overallRatio,
    detailBar,
  };
}

export default function StepProgress() {
  const progress = useAtomValue(exportProgressAtom);
  const plan = useAtomValue(archivePlanAtom);
  const view = deriveStepProgressView(progress, plan?.selectedNodes.length ?? 0);

  return (
    <div className='flex flex-col items-center px-2 py-8'>
      <Loader2
        className='h-10 w-10 text-primary motion-safe:animate-spin'
        strokeWidth={1.75}
        aria-hidden='true'
      />

      <p
        aria-live='polite'
        className='mt-4 mb-0 h-6 w-full max-w-112 truncate text-center text-md font-semibold leading-6 text-fg'
        title={view.phaseLabel}
      >
        {view.phaseLabel}
      </p>

      <p
        className='mt-1 mb-0 h-5 w-full max-w-112 truncate text-center text-xs leading-5 text-fg-muted tabular-nums'
        title={view.appTitle}
      >
        {view.appPrefix}
        {view.appName && <span className='font-medium text-fg'>{view.appName}</span>}
      </p>

      <div className='mt-6 w-full max-w-112'>
        <Stack gap='md'>
          <ProgressBar
            value={view.overallRatio}
            label='全体進捗'
            detail={`${view.overallRatio}%`}
          />

          <ProgressBar
            value={view.detailBar.value}
            indeterminate={view.detailBar.indeterminate}
            label={view.detailBar.label}
            detail={view.detailBar.detail}
            tone='success'
            size='sm'
          />
        </Stack>
      </div>

      <p className='mt-6 mb-0 text-center text-xs text-fg-muted'>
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
