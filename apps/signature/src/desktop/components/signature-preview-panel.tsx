import { Check, Eye, Info, Loader2, RotateCcw } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { FORMAT_LABEL_MAP } from '@/lib/image';
import { formatByteSize } from '@/lib/signature-stroke';
import type { BackgroundMode, ImageFormat } from '@/schema/image';

export type DraftPreview = {
  blob: Blob;
  previewUrl: string;
  fileName: string;
  actualFormat: ImageFormat;
  requestedFormat: ImageFormat;
  fellBack: boolean;
  width: number;
  height: number;
  byteSize: number;
};

type SignaturePreviewPanelProps = {
  preview: DraftPreview;
  effectiveBackground: BackgroundMode;
  isDetailMode: boolean;
  isSubmitting: boolean;
  onBackToDraw: () => void;
  onCommit: () => void;
};

const SignaturePreviewPanel: FC<SignaturePreviewPanelProps> = ({
  preview,
  effectiveBackground,
  isDetailMode,
  isSubmitting,
  onBackToDraw,
  onCommit,
}) => (
  <div className='space-y-3 p-3.5'>
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <div className='flex items-center gap-1.5 text-sm font-semibold text-slate-800'>
        <Eye className='h-4 w-4 text-blue-600' />
        <span>{t('desktop.pad.previewTitle')}</span>
      </div>
      <div className='flex flex-wrap items-center gap-1.5 text-xs text-slate-600'>
        <span className='rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700'>
          {FORMAT_LABEL_MAP[preview.actualFormat]}
        </span>
        <span className='rounded-full bg-slate-100 px-2 py-0.5'>
          {preview.width}×{preview.height}
        </span>
        <span className='rounded-full bg-slate-100 px-2 py-0.5'>
          {formatByteSize(preview.byteSize)}
        </span>
      </div>
    </div>

    {preview.fellBack && (
      <div className='flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800'>
        <Info className='h-4 w-4 shrink-0' />
        <span>
          {t('desktop.pad.fallbackNotice')} ({FORMAT_LABEL_MAP[preview.requestedFormat]} →{' '}
          {FORMAT_LABEL_MAP[preview.actualFormat]})
        </span>
      </div>
    )}

    <div
      className={`flex items-center justify-center overflow-hidden rounded-lg border border-slate-200 p-2 ${
        effectiveBackground === 'transparent' ? 'signature-checkerboard' : 'bg-white'
      }`}
    >
      <img
        src={preview.previewUrl}
        alt={preview.fileName}
        className='max-h-64 w-auto max-w-full object-contain'
      />
    </div>

    <div className='truncate text-xs text-slate-500'>{preview.fileName}</div>

    <div className='flex flex-wrap items-center justify-end gap-2 pt-1'>
      <button
        type='button'
        onClick={onBackToDraw}
        disabled={isSubmitting}
        className='inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'
      >
        <RotateCcw className='h-4 w-4' />
        <span>{t('desktop.pad.backToDraw')}</span>
      </button>

      <button
        type='button'
        onClick={onCommit}
        disabled={isSubmitting}
        className='inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'
      >
        {isSubmitting ? (
          <>
            <Loader2 className='h-4 w-4 animate-spin' />
            <span>{t('desktop.pad.saving')}</span>
          </>
        ) : (
          <>
            <Check className='h-4 w-4' />
            <span>
              {isDetailMode ? t('desktop.pad.saveToRecord') : t('desktop.pad.confirmForSubmit')}
            </span>
          </>
        )}
      </button>
    </div>
  </div>
);

export default SignaturePreviewPanel;
