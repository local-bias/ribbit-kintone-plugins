import { Alert, Badge, Card, Inline, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { FileArchive, ShieldCheck } from 'lucide-react';
import { exportResultAtom } from '../states/wizard';

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export default function StepDone() {
  const result = useAtomValue(exportResultAtom);
  if (!result) return null;

  const { manifest, checksumCount, totalPayloadBytes, fileName } = result;
  const isComplete = manifest.status === 'complete_for_scope';
  const totalRecords = manifest.apps.reduce((sum, a) => sum + a.exportedRecordCount, 0);
  const totalSavedAttachments = manifest.apps.reduce((sum, a) => sum + a.attachmentSavedCount, 0);
  const totalFailedAttachments = manifest.apps.reduce((sum, a) => sum + a.attachmentFailedCount, 0);

  return (
    <Stack gap='md'>
      <Alert
        tone={isComplete ? 'success' : 'warning'}
        title={
          <Inline gap='xs'>
            <span>
              {isComplete
                ? 'アーカイブの作成が完了しました'
                : 'アーカイブの作成が完了しました（一部警告・欠落あり）'}
            </span>
            <Badge tone={isComplete ? 'success' : 'warning'} mono>
              {manifest.status}
            </Badge>
          </Inline>
        }
      >
        <p className='m-0 flex items-center gap-1.5 break-all text-[12.5px] text-fg-body'>
          <FileArchive className='h-3.5 w-3.5 shrink-0 text-fg-muted' strokeWidth={1.75} />
          <span className='font-mono'>{fileName}</span>
        </p>
      </Alert>

      {/* 統計タイル */}
      <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
        <Card elevation={1} padding='sm'>
          <p className='m-0 text-[11px] text-fg-subtle'>収録アプリ</p>
          <p className='mt-1 mb-0 text-[18px] font-semibold text-fg tabular-nums'>
            {manifest.apps.length}
          </p>
        </Card>
        <Card elevation={1} padding='sm'>
          <p className='m-0 text-[11px] text-fg-subtle'>総レコード数</p>
          <p className='mt-1 mb-0 text-[18px] font-semibold text-fg tabular-nums'>
            {totalRecords.toLocaleString()}
          </p>
        </Card>
        <Card elevation={1} padding='sm'>
          <p className='m-0 text-[11px] text-fg-subtle'>添付ファイル</p>
          <p className='mt-1 mb-0 text-[18px] font-semibold text-fg tabular-nums'>
            {totalSavedAttachments.toLocaleString()}
            {totalFailedAttachments > 0 && (
              <span className='ml-1 text-[12px] font-medium text-destructive-fg-soft'>
                (失敗 {totalFailedAttachments})
              </span>
            )}
          </p>
        </Card>
        <Card elevation={1} padding='sm'>
          <p className='m-0 text-[11px] text-fg-subtle'>総ペイロード / SHA-256</p>
          <p className='mt-1 mb-0 text-[14.5px] font-semibold text-fg tabular-nums'>
            {formatBytes(totalPayloadBytes)}
            <span className='mt-0.5 block text-[11px] font-normal text-fg-muted'>
              <ShieldCheck className='mr-0.5 inline h-3 w-3 text-success-fg' strokeWidth={1.75} />
              {checksumCount} ファイル記録済
            </span>
          </p>
        </Card>
      </div>

      {/* アプリ別結果表 */}
      <Card elevation={1} padding='none'>
        <div className='overflow-x-auto'>
          <table className='w-full border-collapse text-left text-[12.5px]'>
            <thead className='border-b border-hairline bg-surface-subtle text-fg-muted'>
              <tr>
                <th className='px-3.5 py-2.5 font-medium'>内部ID</th>
                <th className='px-3.5 py-2.5 font-medium'>アプリ名</th>
                <th className='px-3.5 py-2.5 text-right font-medium'>取得件数</th>
                <th className='px-3.5 py-2.5 text-right font-medium'>添付（成功/全件）</th>
                <th className='px-3.5 py-2.5 font-medium'>結果</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-hairline'>
              {manifest.apps.map((app) => (
                <tr key={app.archiveAppId} className='bg-surface hover:bg-surface-subtle'>
                  <td className='px-3.5 py-2.5 font-mono text-fg-muted'>{app.archiveAppId}</td>
                  <td className='px-3.5 py-2.5 font-medium text-fg'>{app.appName}</td>
                  <td className='px-3.5 py-2.5 text-right text-fg-body tabular-nums'>
                    {app.exportedRecordCount.toLocaleString()}
                  </td>
                  <td className='px-3.5 py-2.5 text-right text-fg-body tabular-nums'>
                    {app.includeAttachments
                      ? `${app.attachmentSavedCount} / ${app.attachmentCount}`
                      : '対象外'}
                  </td>
                  <td className='px-3.5 py-2.5'>
                    <Badge tone={app.status === 'complete_for_scope' ? 'success' : 'warning'} mono>
                      {app.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 警告・エラー詳細 */}
      {manifest.warnings.length > 0 && (
        <Alert tone='warning' title={`記録された警告（${manifest.warnings.length} 件）`}>
          <ul className='m-0 max-h-28 list-disc space-y-0.5 overflow-y-auto pl-4 text-[12px]'>
            {manifest.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Alert>
      )}

      {manifest.errors.length > 0 && (
        <Alert tone='destructive' title={`取得失敗エラー（${manifest.errors.length} 件）`}>
          <ul className='m-0 max-h-28 list-disc space-y-0.5 overflow-y-auto pl-4 text-[12px]'>
            {manifest.errors.map((err) => (
              <li
                key={`${err.scope}-${err.sourceAppId ?? ''}-${err.recordId ?? ''}-${err.fileKey ?? ''}-${err.message}`}
              >
                [{err.scope}] {err.fileName ? `${err.fileName} ` : ''}
                {err.recordId ? `(レコード#${err.recordId}) ` : ''}
                {err.message}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </Stack>
  );
}
