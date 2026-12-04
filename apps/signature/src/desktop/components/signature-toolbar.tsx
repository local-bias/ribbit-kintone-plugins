import { Maximize2, Redo2, Trash2, Undo2 } from 'lucide-react';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import { PEN_COLOR_PRESETS, PEN_WIDTH_PRESETS } from '@/lib/signature-stroke';

type SignatureToolbarProps = {
  penColor: string;
  penWidth: number;
  canUndo: boolean;
  canRedo: boolean;
  canClear: boolean;
  showExpandButton: boolean;
  onPenColorChange: (color: string) => void;
  onPenWidthChange: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExpand: () => void;
};

const SignatureToolbar: FC<SignatureToolbarProps> = ({
  penColor,
  penWidth,
  canUndo,
  canRedo,
  canClear,
  showExpandButton,
  onPenColorChange,
  onPenWidthChange,
  onUndo,
  onRedo,
  onClear,
  onExpand,
}) => (
  <div className='flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-2'>
    <div className='flex flex-wrap items-center gap-3'>
      <fieldset
        className='m-0 flex items-center gap-1.5 border-0 p-0'
        aria-label={t('desktop.pad.penColor')}
      >
        {PEN_COLOR_PRESETS.map((preset) => {
          const active = penColor.toLowerCase() === preset.value.toLowerCase();
          return (
            <button
              key={preset.id}
              type='button'
              aria-label={`${t('desktop.pad.penColor')}: ${t(preset.i18nKey)}`}
              aria-pressed={active}
              onClick={() => onPenColorChange(preset.value)}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition ${
                active
                  ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-500/30'
                  : 'border-slate-300 bg-white hover:border-slate-400'
              }`}
            >
              <span
                className='block h-4 w-4 rounded-full'
                style={{ backgroundColor: preset.value }}
              />
            </button>
          );
        })}
      </fieldset>

      <span className='h-5 w-px bg-slate-200' aria-hidden='true' />

      <fieldset
        className='m-0 flex items-center gap-1 border-0 p-0'
        aria-label={t('desktop.pad.penWidth')}
      >
        {PEN_WIDTH_PRESETS.map((preset) => {
          const active = Math.abs(penWidth - preset.value) < 0.75;
          return (
            <button
              key={preset.id}
              type='button'
              aria-pressed={active}
              onClick={() => onPenWidthChange(preset.value)}
              className={`min-h-8 min-w-9 cursor-pointer rounded-md border px-2 py-1 text-xs font-medium transition ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t(preset.i18nKey)}
            </button>
          );
        })}
      </fieldset>
    </div>

    <div className='flex items-center gap-1'>
      <button
        type='button'
        onClick={onUndo}
        disabled={!canUndo}
        title={t('desktop.pad.undo')}
        aria-label={t('desktop.pad.undo')}
        className='inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40'
      >
        <Undo2 className='h-3.5 w-3.5' />
        <span className='hidden sm:inline'>{t('desktop.pad.undo')}</span>
      </button>

      <button
        type='button'
        onClick={onRedo}
        disabled={!canRedo}
        title={t('desktop.pad.redo')}
        aria-label={t('desktop.pad.redo')}
        className='inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40'
      >
        <Redo2 className='h-3.5 w-3.5' />
      </button>

      <button
        type='button'
        onClick={onClear}
        disabled={!canClear}
        title={t('desktop.pad.clear')}
        aria-label={t('desktop.pad.clear')}
        className='inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40'
      >
        <Trash2 className='h-3.5 w-3.5' />
        <span className='hidden sm:inline'>{t('desktop.pad.clear')}</span>
      </button>

      {showExpandButton && (
        <button
          type='button'
          onClick={onExpand}
          title={t('desktop.pad.expand')}
          aria-label={t('desktop.pad.expand')}
          className='inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100'
        >
          <Maximize2 className='h-3.5 w-3.5' />
        </button>
      )}
    </div>
  </div>
);

export default SignatureToolbar;
