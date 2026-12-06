import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { IconButton, MenuItem, TextField, Tooltip } from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import type { FC } from 'react';
import { basisFieldsState } from '@/config/states/kintone';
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
  const updateRow = (i: number, patch: Partial<Adjustment>) => {
    const target = adjustments[i];
    if (!target) return;
    onChange(adjustments.toSpliced(i, 1, { ...target, ...patch }));
  };

  return (
    <div className='flex flex-col gap-3'>
      {adjustments.map((value, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 調整ルールはIDを持たずインデックスで更新・削除するため
        <div key={i} className='flex flex-wrap items-center gap-3'>
          <span className='w-6 text-sm text-muted-foreground'>{i + 1}.</span>
          <TextField
            label='操作モード'
            value={value.type}
            select
            sx={{ width: 160 }}
            onChange={(e) => updateRow(i, { type: e.target.value as Adjustment['type'] })}
          >
            {ADJUSTMENT_TYPES.map(({ label, value: optionValue }) => (
              <MenuItem key={optionValue} value={optionValue}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label='操作する単位'
            value={value.target}
            select
            sx={{ width: 130 }}
            onChange={(e) => updateRow(i, { target: e.target.value as Adjustment['target'] })}
          >
            {ADJUSTMENT_TARGETS.map(({ label, value: optionValue }) => (
              <MenuItem key={optionValue} value={optionValue}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          {(value.type === 'add' || value.type === 'subtract') && (
            <>
              <TextField
                label='基準値の種類'
                value={value.basisType}
                select
                sx={{ width: 160 }}
                onChange={(e) =>
                  updateRow(i, { basisType: e.target.value as Adjustment['basisType'] })
                }
              >
                {ADJUSTMENT_BASIS_TYPES.map(({ label, value: optionValue }) => (
                  <MenuItem key={optionValue} value={optionValue}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              {value.basisType === 'static' && (
                <TextField
                  label='基準値'
                  type='number'
                  value={value.staticValue}
                  sx={{ width: 140 }}
                  onChange={(e) => updateRow(i, { staticValue: Number(e.target.value) })}
                />
              )}
              {value.basisType === 'field' && (
                <JotaiFieldSelect
                  label='基準フィールド'
                  fieldPropertiesAtom={basisFieldsState}
                  fieldCode={value.basisFieldCode}
                  sx={{ width: 280 }}
                  onChange={(fieldCode) => updateRow(i, { basisFieldCode: fieldCode })}
                />
              )}
            </>
          )}
          <div className='flex items-center gap-1'>
            <Tooltip title='設定を追加'>
              <IconButton size='small' aria-label='設定を追加' onClick={() => addRow(i)}>
                <AddIcon fontSize='small' />
              </IconButton>
            </Tooltip>
            {adjustments.length > 1 && (
              <Tooltip title='この設定を削除'>
                <IconButton size='small' aria-label='この設定を削除' onClick={() => deleteRow(i)}>
                  <DeleteIcon fontSize='small' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
