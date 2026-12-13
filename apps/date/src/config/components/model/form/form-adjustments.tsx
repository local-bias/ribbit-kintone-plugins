import {
  Badge,
  FieldCombobox,
  IconButton,
  NumberField,
  SelectField,
  Skeleton,
} from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { adjustmentBasisFieldComboboxItemsAtom } from '@/config/states/kintone';
import { LANGUAGE } from '@/lib/global';
import {
  ADJUSTMENT_BASIS_TYPES,
  ADJUSTMENT_TARGETS,
  ADJUSTMENT_TYPES,
  getNewAdjustment,
} from '@/lib/plugin';
import type { Adjustment } from '@/schema/plugin-config';

export const formatAdjustmentSummary = (adjustment: Adjustment): string => {
  const { target, basisType, basisFieldCode, staticValue, type } = adjustment;
  const targetLabel =
    ADJUSTMENT_TARGETS.find((item) => item.value === adjustment.target)?.label ?? '';
  const typeLabel = type === 'add' ? '加算' : '減算';

  if (type === 'start') {
    if (target === 'year') return '1月に設定';
    if (target === 'month') return '1日に設定';
    if (target === 'day') return '0時に設定';
    if (target === 'hour') return '0分に設定';
    return '0秒に設定';
  }
  if (type === 'end') {
    if (target === 'year') return '12月に設定';
    if (target === 'month') return '末日に設定';
    if (target === 'day') return '23時に設定';
    if (target === 'hour') return '59分に設定';
    return '59秒に設定';
  }

  if (basisType === 'static') {
    if (staticValue === 0) {
      return '変更なし';
    }
    return `${targetLabel}を${staticValue}${typeLabel}`;
  }
  return `フィールド「${basisFieldCode || '未選択'}」の値だけ${targetLabel}を${typeLabel}`;
};

const AdjustmentBasisFieldSelect: FC<{
  value: string;
  onChange: (fieldCode: string) => void;
}> = ({ value, onChange }) => {
  const fields = useAtomValue(adjustmentBasisFieldComboboxItemsAtom);
  return (
    <FieldCombobox
      label='基準フィールド'
      fields={fields}
      value={value}
      size='sm'
      width='md'
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      onChange={(nextCode) => onChange(nextCode)}
    />
  );
};

type Props = {
  adjustments: Adjustment[];
  onChange: (next: Adjustment[]) => void;
};

export const CalculationAdjustmentsForm: FC<Props> = ({ adjustments, onChange }) => {
  const addRow = (i: number) => {
    onChange(adjustments.toSpliced(i + 1, 0, getNewAdjustment()));
  };
  const deleteRow = (i: number) => {
    onChange(adjustments.filter((_, index) => index !== i));
  };
  const moveRow = (i: number, delta: -1 | 1) => {
    const targetIndex = i + delta;
    if (targetIndex < 0 || targetIndex >= adjustments.length) return;
    const next = [...adjustments];
    const [moved] = next.splice(i, 1);
    if (!moved) return;
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };
  const updateRow = (i: number, patch: Partial<Adjustment>) => {
    const target = adjustments[i];
    if (!target) return;
    onChange(adjustments.toSpliced(i, 1, { ...target, ...patch }));
  };

  return (
    <div className='flex flex-col gap-2.5'>
      {adjustments.map((value, i) => {
        const isStartOrEnd = value.type === 'start' || value.type === 'end';
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: 調整ルールはIDを持たずインデックスで更新・移動・削除するため
            key={i}
            className='flex flex-wrap items-center gap-2.5 rounded-control border border-hairline bg-bg-subtle p-3'
          >
            <Badge tone='neutral' mono>
              {i + 1}
            </Badge>

            <SelectField
              label='操作モード'
              value={value.type}
              size='sm'
              width='sm'
              options={ADJUSTMENT_TYPES}
              onChange={(event) =>
                updateRow(i, { type: event.currentTarget.value as Adjustment['type'] })
              }
            />

            <SelectField
              label='操作する単位'
              value={value.target}
              size='sm'
              width='xs'
              options={ADJUSTMENT_TARGETS}
              onChange={(event) =>
                updateRow(i, { target: event.currentTarget.value as Adjustment['target'] })
              }
            />

            {isStartOrEnd ? (
              <Badge tone='primary'>{formatAdjustmentSummary(value)}</Badge>
            ) : (
              <>
                <SelectField
                  label='基準値の種類'
                  value={value.basisType}
                  size='sm'
                  width='sm'
                  options={ADJUSTMENT_BASIS_TYPES}
                  onChange={(event) =>
                    updateRow(i, {
                      basisType: event.currentTarget.value as Adjustment['basisType'],
                    })
                  }
                />
                {value.basisType === 'static' && (
                  <NumberField
                    label='基準値'
                    value={value.staticValue}
                    size='sm'
                    width='sm'
                    showStepper
                    onValueChange={(staticValue) => updateRow(i, { staticValue })}
                  />
                )}
                {value.basisType === 'field' && (
                  <Suspense fallback={<Skeleton width='md' height='input' />}>
                    <AdjustmentBasisFieldSelect
                      value={value.basisFieldCode}
                      onChange={(basisFieldCode) => updateRow(i, { basisFieldCode })}
                    />
                  </Suspense>
                )}
              </>
            )}

            <div className='ml-auto flex shrink-0 items-center gap-0.5'>
              {adjustments.length > 1 && (
                <>
                  <IconButton
                    size='sm'
                    aria-label='この調整を上へ移動'
                    title='上へ移動'
                    disabled={i === 0}
                    onClick={() => moveRow(i, -1)}
                  >
                    <ArrowUp className='size-4' strokeWidth={1.75} />
                  </IconButton>
                  <IconButton
                    size='sm'
                    aria-label='この調整を下へ移動'
                    title='下へ移動'
                    disabled={i === adjustments.length - 1}
                    onClick={() => moveRow(i, 1)}
                  >
                    <ArrowDown className='size-4' strokeWidth={1.75} />
                  </IconButton>
                </>
              )}
              <IconButton
                size='sm'
                aria-label='設定を追加'
                title='設定を追加'
                onClick={() => addRow(i)}
              >
                <Plus className='size-4' strokeWidth={1.75} />
              </IconButton>
              {adjustments.length > 1 && (
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label='この設定を削除'
                  title='この設定を削除'
                  onClick={() => deleteRow(i)}
                >
                  <Trash2 className='size-4' strokeWidth={1.75} />
                </IconButton>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
