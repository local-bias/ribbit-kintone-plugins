import { useAtomValue, useSetAtom } from 'jotai';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { FC } from 'react';
import { getValidCompareFields } from '@/lib/plugin';
import type { NumberToleranceMode } from '@/schema/plugin-config';
import {
  currentConditionAtom,
  hasToleranceOverridesAtom,
  resetToleranceOverridesAtom,
  setFieldToleranceOverrideAtom,
  showTolerancePanelAtom,
  sourceFieldLabelsAtom,
  toleranceOverridesAtom,
} from '../states';

export const TolerancePanel: FC = () => {
  const condition = useAtomValue(currentConditionAtom);
  const showPanel = useAtomValue(showTolerancePanelAtom);
  const setShowPanel = useSetAtom(showTolerancePanelAtom);
  const overrides = useAtomValue(toleranceOverridesAtom);
  const hasOverrides = useAtomValue(hasToleranceOverridesAtom);
  const sourceFieldLabels = useAtomValue(sourceFieldLabelsAtom);
  const setFieldOverride = useSetAtom(setFieldToleranceOverrideAtom);
  const resetOverrides = useSetAtom(resetToleranceOverridesAtom);

  if (!showPanel || !condition) {
    return null;
  }

  const compareFields = getValidCompareFields(condition);
  if (compareFields.length === 0) {
    return null;
  }

  return (
    <section
      aria-label='許容誤差シミュレーション'
      className='p-4 rounded-lg border border-primary/30 bg-card flex flex-col gap-3'
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-2'>
          <SlidersHorizontal className='w-4 h-4 text-primary' aria-hidden='true' />
          <h2 className='text-sm font-semibold text-foreground'>許容誤差のリアルタイム調整</h2>
          <span className='text-xs text-muted-foreground'>
            （この画面での一時シミュレーション用・プラグイン設定は上書きされません）
          </span>
        </div>
        <div className='flex items-center gap-2'>
          {hasOverrides && (
            <button
              type='button'
              onClick={() => resetOverrides()}
              className='inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border text-xs font-medium text-foreground hover:bg-accent transition-colors cursor-pointer'
            >
              <RotateCcw className='w-3.5 h-3.5' aria-hidden='true' />
              設定値に戻す
            </button>
          )}
          <button
            type='button'
            onClick={() => setShowPanel(false)}
            aria-label='許容誤差パネルを閉じる'
            className='p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer'
          >
            <X className='w-4 h-4' />
          </button>
        </div>
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'>
        {compareFields.map((field) => {
          const ov = overrides[field.id];
          const label =
            field.label || sourceFieldLabels[field.sourceFieldCode] || field.sourceFieldCode;
          const mode = ov?.numberToleranceMode ?? field.numberToleranceMode;
          const numVal = ov?.numberToleranceValue ?? field.numberToleranceValue;
          const dateDays = ov?.dateToleranceDays ?? field.dateToleranceDays;
          const ignoreCase = ov?.ignoreCase ?? field.ignoreCase;
          const ignoreWhitespace = ov?.ignoreWhitespace ?? field.ignoreWhitespace;
          const ignoreWidth = ov?.ignoreWidth ?? field.ignoreWidth;

          return (
            <div
              key={field.id}
              className='p-3 rounded-md border border-border bg-muted/30 flex flex-col gap-2'
            >
              <div className='text-xs font-semibold text-foreground'>{label}</div>

              {field.compareType === 'number' && (
                <div className='flex flex-wrap items-center gap-2'>
                  <select
                    aria-label={`${label}の許容誤差モード`}
                    value={mode}
                    onChange={(e) =>
                      setFieldOverride({
                        fieldId: field.id,
                        patch: { numberToleranceMode: e.target.value as NumberToleranceMode },
                      })
                    }
                    className='px-2 py-1 rounded-md border border-input bg-background text-xs text-foreground'
                  >
                    <option value='none'>完全一致</option>
                    <option value='absolute'>絶対値 (±)</option>
                    <option value='percentage'>比率 (±%)</option>
                  </select>

                  {mode !== 'none' && (
                    <div className='inline-flex items-center gap-1'>
                      <span className='text-xs text-muted-foreground'>±</span>
                      <input
                        type='number'
                        min={0}
                        step={mode === 'percentage' ? 0.1 : 1}
                        aria-label={`${label}の許容誤差値`}
                        value={numVal}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setFieldOverride({
                            fieldId: field.id,
                            patch: { numberToleranceValue: Number.isNaN(v) ? 0 : Math.max(0, v) },
                          });
                        }}
                        className='w-24 px-2 py-1 rounded-md border border-input bg-background text-xs text-foreground tabular-nums'
                      />
                      {mode === 'percentage' && (
                        <span className='text-xs text-muted-foreground'>%</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {field.compareType === 'date' && (
                <div className='inline-flex items-center gap-1.5'>
                  <span className='text-xs text-muted-foreground'>許容日数 ±</span>
                  <input
                    type='number'
                    min={0}
                    step={1}
                    aria-label={`${label}の許容日数`}
                    value={dateDays}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setFieldOverride({
                        fieldId: field.id,
                        patch: {
                          dateToleranceDays: Number.isNaN(v) ? 0 : Math.max(0, Math.floor(v)),
                        },
                      });
                    }}
                    className='w-20 px-2 py-1 rounded-md border border-input bg-background text-xs text-foreground tabular-nums'
                  />
                  <span className='text-xs text-muted-foreground'>日</span>
                </div>
              )}

              {field.compareType === 'text' && (
                <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs text-foreground'>
                  <label className='inline-flex items-center gap-1 cursor-pointer'>
                    <input
                      type='checkbox'
                      checked={ignoreCase}
                      onChange={(e) =>
                        setFieldOverride({
                          fieldId: field.id,
                          patch: { ignoreCase: e.target.checked },
                        })
                      }
                    />
                    大小無視
                  </label>
                  <label className='inline-flex items-center gap-1 cursor-pointer'>
                    <input
                      type='checkbox'
                      checked={ignoreWhitespace}
                      onChange={(e) =>
                        setFieldOverride({
                          fieldId: field.id,
                          patch: { ignoreWhitespace: e.target.checked },
                        })
                      }
                    />
                    空白無視
                  </label>
                  <label className='inline-flex items-center gap-1 cursor-pointer'>
                    <input
                      type='checkbox'
                      checked={ignoreWidth}
                      onChange={(e) =>
                        setFieldOverride({
                          fieldId: field.id,
                          patch: { ignoreWidth: e.target.checked },
                        })
                      }
                    />
                    全半角無視
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
