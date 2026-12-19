import { Button, Dialog } from '@repo/design-system';
import { Download } from 'lucide-react';
import { type FC, useEffect, useState } from 'react';
import { t } from '@/lib/i18n';
import { triggerBrowserDownload } from '@/lib/pdf/generator';

type PdfPreviewModalProps = {
  pdfBytes: Uint8Array;
  fileName: string;
  onClose: () => void;
};

export const PdfPreviewModal: FC<PdfPreviewModalProps> = ({ pdfBytes, fileName, onClose }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pdfBytes]);

  return (
    <Dialog.Root open onClose={onClose} size='lg'>
      <Dialog.Header closeLabel='閉じる'>
        <Dialog.Title>{t('desktop.preview.title')}</Dialog.Title>
        <Dialog.Description>{fileName}</Dialog.Description>
      </Dialog.Header>

      <Dialog.Body>
        <div className='h-(--rb-preview-h) w-full overflow-hidden rounded-control border border-hairline bg-surface-subtle'>
          {blobUrl && <iframe title={fileName} src={blobUrl} className='h-full w-full border-0' />}
        </div>
      </Dialog.Body>

      <Dialog.Footer>
        <Button variant='outline' onClick={onClose}>
          閉じる
        </Button>
        <Button
          variant='primary'
          startIcon={<Download className='h-4 w-4' strokeWidth={1.75} />}
          onClick={() => triggerBrowserDownload(pdfBytes, fileName, 'application/pdf')}
        >
          {t('desktop.preview.download')}
        </Button>
      </Dialog.Footer>
    </Dialog.Root>
  );
};
