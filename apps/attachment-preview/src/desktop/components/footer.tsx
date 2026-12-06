import { Button } from '@mui/material';
import { downloadBlob } from '@repo/utils';
import { useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  previewBlobAtom,
  previewFileKeyAtom,
  previewFileNameAtom,
  previewRequestIdAtom,
} from '../public-state';

function triggerSafeDownload(blob: Blob, fileName: string | null): void {
  // HTML/SVG 等が同一オリジン上で実行されないよう MIME タイプを octet-stream に固定する
  downloadBlob(blob, fileName?.split('/').pop() || 'download', { forceOctetStream: true });
}

function DownloadButton() {
  const blob = useAtomValue(previewBlobAtom);
  const fileName = useAtomValue(previewFileNameAtom);

  if (!blob) {
    return null;
  }

  return (
    <Button
      type='button'
      variant='contained'
      size='small'
      color='primary'
      className='rad:truncate'
      onClick={() => triggerSafeDownload(blob, fileName)}
    >
      このファイルをダウンロード
    </Button>
  );
}

export default function Footer() {
  const fileKey = useAtomValue(previewFileKeyAtom);
  const requestId = useAtomValue(previewRequestIdAtom);

  return (
    <div className='rad:flex rad:justify-end rad:p-4 rad:border-t rad:border-border rad:bg-background'>
      <ErrorBoundary
        resetKeys={[fileKey, requestId]}
        fallback={
          <Button variant='contained' size='small' color='primary' disabled>
            このファイルをダウンロード
          </Button>
        }
      >
        <Suspense
          fallback={
            <Button variant='contained' size='small' color='primary' disabled>
              このファイルをダウンロード
            </Button>
          }
        >
          <DownloadButton />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
