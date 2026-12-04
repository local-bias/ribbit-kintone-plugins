import { Drawer as MuiDrawer } from '@mui/material';
import { LoaderWithLabel } from '@repo/ui';
import { useAtomValue, useSetAtom } from 'jotai';
import { FileX2 } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { toSafePdfBlob } from '@/lib/files';
import {
  handleDrawerCloseAtom,
  previewFileAtom,
  previewFileKeyAtom,
  previewFileNameAtom,
  showDrawerAtom,
} from '../public-state';

function Placeholder() {
  return (
    <div className='rad:w-full rad:h-full rad:grid rad:place-items-center'>
      <LoaderWithLabel label='PDFを読み込んでいます' />
    </div>
  );
}

function ErrorPlaceholder() {
  return (
    <div className='rad:w-full rad:h-full rad:grid rad:place-items-center rad:text-foreground/70'>
      <div className='rad:p-4 rad:grid rad:place-items-center rad:gap-8'>
        <div>ファイルの読み込みに失敗しました。</div>
        <FileX2 className='rad:w-16 rad:h-16' />
      </div>
    </div>
  );
}

function PDFPreview() {
  const pdfFile = useAtomValue(previewFileAtom);
  const fileName = useAtomValue(previewFileNameAtom);
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'ready'; url: string } | { status: 'error' }
  >({ status: 'loading' });

  useEffect(() => {
    if (!pdfFile) {
      setState({ status: 'error' });
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    setState({ status: 'loading' });

    toSafePdfBlob(pdfFile)
      .then((safeBlob) => {
        if (!active) {
          return;
        }
        if (!safeBlob) {
          setState({ status: 'error' });
          return;
        }
        objectUrl = URL.createObjectURL(safeBlob);
        setState({ status: 'ready', url: objectUrl });
      })
      .catch(() => {
        if (active) {
          setState({ status: 'error' });
        }
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [pdfFile]);

  if (state.status === 'loading') {
    return <Placeholder />;
  }
  if (state.status === 'error') {
    return <ErrorPlaceholder />;
  }

  return (
    <iframe
      src={state.url}
      title={fileName ?? 'PDF プレビュー'}
      className='rad:border-0 rad:w-full rad:h-full'
    />
  );
}

export default function Drawer() {
  const open = useAtomValue(showDrawerAtom);
  const fileKey = useAtomValue(previewFileKeyAtom);
  const onClose = useSetAtom(handleDrawerCloseAtom);

  return (
    <div>
      <MuiDrawer
        anchor='right'
        open={open}
        onClose={onClose}
        slotProps={{ paper: { className: 'rad:w-[80svw]' } }}
      >
        {fileKey ? (
          <PluginErrorBoundary key={fileKey}>
            <Suspense fallback={<Placeholder />}>
              <PDFPreview />
            </Suspense>
          </PluginErrorBoundary>
        ) : null}
      </MuiDrawer>
    </div>
  );
}
