import { CheckCircle2, PenTool, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { FORMAT_LABEL_MAP } from '@/lib/image';
import { formatByteSize } from '@/lib/signature-stroke';
import type { BackgroundMode } from '@/schema/image';
import type { PendingSignature, SavedSignature } from '../state';

type PendingStatusCardProps = {
  signature: PendingSignature;
  effectiveBackground: BackgroundMode;
  onCancel: () => void;
  onRedraw: () => void;
};

export const PendingSignatureCard: FC<PendingStatusCardProps> = ({
  signature,
  effectiveBackground,
  onCancel,
  onRedraw,
}) => (
  <div className='space-y-3 p-3.5'>
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <span className='inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200'>
        <CheckCircle2 className='h-3.5 w-3.5' />
        {t('desktop.pad.confirmedBadge')}
      </span>
      <span className='text-xs text-slate-500'>
        {FORMAT_LABEL_MAP[signature.actualFormat]} · {formatByteSize(signature.byteSize)}
      </span>
    </div>

    <div
      className={`flex items-center justify-center overflow-hidden rounded-lg border border-slate-200 p-2 ${
        effectiveBackground === 'transparent' ? 'signature-checkerboard' : 'bg-white'
      }`}
    >
      <img
        src={signature.previewUrl}
        alt={signature.fileName}
        className='max-h-56 w-auto max-w-full object-contain'
      />
    </div>

    <div className='flex flex-wrap items-center justify-end gap-2'>
      <button
        type='button'
        onClick={onCancel}
        className='inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50'
      >
        <Trash2 className='h-3.5 w-3.5' />
        <span>{t('desktop.pad.cancelConfirmed')}</span>
      </button>
      <button
        type='button'
        onClick={onRedraw}
        className='inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50'
      >
        <RotateCcw className='h-3.5 w-3.5' />
        <span>{t('desktop.pad.redraw')}</span>
      </button>
    </div>
  </div>
);

type SavedStatusCardProps = {
  signature: SavedSignature;
  onNewSignature: () => void;
};

export const SavedSignatureCard: FC<SavedStatusCardProps> = ({ signature, onNewSignature }) => (
  <div className='space-y-3 p-3.5'>
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
          signature.source === 'just-saved'
            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            : 'bg-blue-50 text-blue-700 ring-blue-200'
        }`}
      >
        <CheckCircle2 className='h-3.5 w-3.5' />
        {signature.source === 'just-saved'
          ? t('desktop.pad.savedBadge')
          : t('desktop.pad.existingBadge')}
      </span>
      <span className='truncate text-xs text-slate-500'>
        {signature.fileName}
        {signature.byteSize !== undefined ? ` · ${formatByteSize(signature.byteSize)}` : ''}
      </span>
    </div>

    <div className='signature-checkerboard flex items-center justify-center overflow-hidden rounded-lg border border-slate-200 p-2'>
      <img
        src={signature.previewUrl}
        alt={signature.fileName}
        className='max-h-56 w-auto max-w-full object-contain'
      />
    </div>

    {signature.source === 'just-saved' && (
      <div className='flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600'>
        <span>{t('desktop.pad.reloadHint')}</span>
        <button
          type='button'
          onClick={() => window.location.reload()}
          className='inline-flex cursor-pointer items-center gap-1 font-semibold text-blue-600 hover:underline'
        >
          <RefreshCw className='h-3.5 w-3.5' />
          <span>{t('desktop.pad.reloadButton')}</span>
        </button>
      </div>
    )}

    <div className='flex justify-end'>
      <button
        type='button'
        onClick={onNewSignature}
        className='inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50'
      >
        <PenTool className='h-3.5 w-3.5' />
        <span>{t('desktop.pad.newSignature')}</span>
      </button>
    </div>
  </div>
);
