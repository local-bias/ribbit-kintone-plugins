import { useArray } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Autocomplete,
  Box,
  IconButton,
  MenuItem,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import { produce } from 'immer';
import { type FC, Suspense, useCallback } from 'react';
import { smartViewEdition } from '#edition';
import { t } from '@/lib/i18n';
import { getNewExtractedInput } from '@/lib/plugin';
import type { PluginExtractedInput, PluginExtractedInputType } from '@/schema/plugin-config';
import { extractedInputFieldsAtom, type ViewFieldProperty } from '../../../states/app-fields';
import { extractedInputsAtom } from '../../../states/plugin';

const INPUT_TYPES: { type: PluginExtractedInputType; label: string }[] = [
  { type: 'text', label: t('config.app.form.extractedInputs.type.text') },
  {
    type: 'autocomplete',
    label: t('config.app.form.extractedInputs.type.dropdown'),
  },
  {
    type: 'multi-select',
    label: t('config.app.form.extractedInputs.type.multiSelect'),
  },
  { type: 'date', label: t('config.app.form.extractedInputs.type.date') },
  { type: 'month', label: t('config.app.form.extractedInputs.type.month') },
  { type: 'year', label: t('config.app.form.extractedInputs.type.year') },
];

/** date/month/year のみ相対値の初期値を指定できる */
const RELATIVE_SUPPORTED_TYPES: ReadonlySet<PluginExtractedInputType> = new Set([
  'date',
  'month',
  'year',
]);

const RELATIVE_UNITS: { unit: PluginExtractedInput['defaultRelativeUnit']; label: string }[] = [
  { unit: 'day', label: t('config.app.form.extractedInputs.defaultValue.relativeUnit.day') },
  { unit: 'month', label: t('config.app.form.extractedInputs.defaultValue.relativeUnit.month') },
  { unit: 'year', label: t('config.app.form.extractedInputs.defaultValue.relativeUnit.year') },
];

/** 入力タイプに対応する固定値入力欄の HTML type を返す */
function getStaticInputType(type: PluginExtractedInputType): string {
  switch (type) {
    case 'date':
      return 'date';
    case 'month':
      return 'month';
    case 'year':
      return 'number';
    default:
      return 'text';
  }
}

type FieldSelectProps = { fieldCode: string; joinConditionId: string | null; i: number };

function FieldSelect({ fieldCode, joinConditionId, i }: FieldSelectProps) {
  const fields = useAtomValue(extractedInputFieldsAtom);
  const onFieldChange = useAtomCallback(
    useCallback((_, set, rowIndex: number, value: ViewFieldProperty | null) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[rowIndex];
          if (!draftItem) {
            return;
          }
          draftItem.fieldCode = value?.code ?? '';
          draftItem.joinConditionId = smartViewEdition.features.join
            ? (value?.joinConditionId ?? null)
            : null;
        })
      );
    }, [])
  );
  return (
    <Autocomplete
      value={
        fields.find(
          (field) => field.code === fieldCode && field.joinConditionId === joinConditionId
        ) ?? null
      }
      sx={{ width: '350px' }}
      options={fields}
      isOptionEqualToValue={(option, v) =>
        option.code === v.code && option.joinConditionId === v.joinConditionId
      }
      getOptionLabel={(option) =>
        `${option.appName ? `【${option.appName}】` : ''}${option.label}(${option.code})`
      }
      onChange={(_, field) => onFieldChange(i, field)}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props;
        return (
          <Box key={key} component='li' {...optionProps}>
            <div className='grid'>
              {option.appName && (
                <div className='text-xs text-blue-400'>
                  {t('common.autocomplete.options.appName', option.appName)}
                </div>
              )}
              <div className='text-xs text-gray-400'>
                {t('common.autocomplete.options.fieldCode', option.code)}
              </div>
              {option.label}
            </div>
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={t('config.app.form.extractedInputs.fieldCode.label')}
          slotProps={{ inputLabel: { shrink: true } }}
          variant='outlined'
          color='primary'
        />
      )}
    />
  );
}

function FieldSelectContainer(props: FieldSelectProps) {
  return (
    <Suspense fallback={<Skeleton variant='rounded' width={350} height={56} />}>
      <FieldSelect {...props} />
    </Suspense>
  );
}

type DefaultValueEditorProps = { input: PluginExtractedInput; index: number };

/** 各検索フォームの初期値（固定値・相対値）を設定する欄 */
function DefaultValueEditor({ input, index }: DefaultValueEditorProps) {
  const supportsRelative = RELATIVE_SUPPORTED_TYPES.has(input.type);
  const isMultiSelect = input.type === 'multi-select';

  const onDefaultValueTypeChange = useAtomCallback(
    useCallback((_, set, i: number, value: PluginExtractedInput['defaultValueType']) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultValueType = value;
        })
      );
    }, [])
  );

  const onStaticValueChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultStaticValue = value;
        })
      );
    }, [])
  );

  const onStaticValuesChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      const values = value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultStaticValues = values;
        })
      );
    }, [])
  );

  const onRelativeAmountChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      const amount = Number.parseInt(value, 10);
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultRelativeAmount = Number.isNaN(amount) ? 0 : amount;
        })
      );
    }, [])
  );

  const onRelativeUnitChange = useAtomCallback(
    useCallback((_, set, i: number, value: PluginExtractedInput['defaultRelativeUnit']) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.defaultRelativeUnit = value;
        })
      );
    }, [])
  );

  return (
    <div className='flex flex-wrap items-start gap-3'>
      <TextField
        select
        label={t('config.app.form.extractedInputs.defaultValue.label')}
        color='primary'
        size='small'
        value={input.defaultValueType}
        sx={{ width: '200px' }}
        onChange={(e) =>
          onDefaultValueTypeChange(
            index,
            e.target.value as PluginExtractedInput['defaultValueType']
          )
        }
      >
        <MenuItem value='none'>
          {t('config.app.form.extractedInputs.defaultValue.type.none')}
        </MenuItem>
        <MenuItem value='static'>
          {t('config.app.form.extractedInputs.defaultValue.type.static')}
        </MenuItem>
        {supportsRelative && (
          <MenuItem value='relative'>
            {t('config.app.form.extractedInputs.defaultValue.type.relative')}
          </MenuItem>
        )}
      </TextField>

      {input.defaultValueType === 'static' && !isMultiSelect && (
        <TextField
          variant='outlined'
          color='primary'
          size='small'
          type={getStaticInputType(input.type)}
          label={t('config.app.form.extractedInputs.defaultValue.staticValue.label')}
          value={input.defaultStaticValue}
          onChange={(e) => onStaticValueChange(index, e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ width: '220px' }}
        />
      )}

      {input.defaultValueType === 'static' && isMultiSelect && (
        <TextField
          variant='outlined'
          color='primary'
          size='small'
          label={t('config.app.form.extractedInputs.defaultValue.staticValues.label')}
          value={input.defaultStaticValues.join(', ')}
          onChange={(e) => onStaticValuesChange(index, e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ width: '320px' }}
        />
      )}

      {input.defaultValueType === 'relative' && supportsRelative && (
        <div className='flex flex-col gap-1'>
          <div className='flex items-center gap-2'>
            <TextField
              variant='outlined'
              color='primary'
              size='small'
              type='number'
              label={t('config.app.form.extractedInputs.defaultValue.relativeAmount.label')}
              value={String(input.defaultRelativeAmount)}
              onChange={(e) => onRelativeAmountChange(index, e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ width: '120px' }}
            />
            <TextField
              select
              color='primary'
              size='small'
              value={input.defaultRelativeUnit}
              sx={{ width: '110px' }}
              onChange={(e) =>
                onRelativeUnitChange(
                  index,
                  e.target.value as PluginExtractedInput['defaultRelativeUnit']
                )
              }
            >
              {RELATIVE_UNITS.map(({ unit, label }) => (
                <MenuItem key={unit} value={unit}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </div>
          <span className='text-xs text-gray-400'>
            {t('config.app.form.extractedInputs.defaultValue.relative.help')}
          </span>
        </div>
      )}
    </div>
  );
}

const Component: FC = () => {
  const extractedInputs = useAtomValue(extractedInputsAtom);
  const { addItem, deleteItem } = useArray<PluginExtractedInput>(extractedInputsAtom);

  const onTypeChange = useAtomCallback(
    useCallback((_, set, rowIndex: number, value: PluginExtractedInputType) => {
      set(extractedInputsAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[rowIndex];
          if (!draftItem) {
            return;
          }
          draftItem.type = value;
          // 相対値は date/month/year のみ有効。非対応タイプに切り替えたら初期値なしへ戻す
          if (draftItem.defaultValueType === 'relative' && !RELATIVE_SUPPORTED_TYPES.has(value)) {
            draftItem.defaultValueType = 'none';
          }
        })
      );
    }, [])
  );

  const maxExtractedInputs = smartViewEdition.limits.maxExtractedInputs;
  const canAddInput = maxExtractedInputs === null || extractedInputs.length < maxExtractedInputs;

  return (
    <div className='grid gap-3'>
      {extractedInputs.map((input, i) => (
        <div
          key={i}
          className='rounded-lg border border-gray-200 bg-white shadow-sm transition-colors hover:border-gray-300'
        >
          <div className='flex flex-wrap items-center gap-3 p-4'>
            <span className='grid h-7 w-7 place-items-center rounded-full bg-gray-100 text-xs font-bold text-gray-500'>
              {i + 1}
            </span>
            <TextField
              select
              label={t('config.app.form.extractedInputs.type.label')}
              color='primary'
              value={input.type}
              sx={{ width: '200px' }}
              onChange={(e) => onTypeChange(i, e.target.value as PluginExtractedInputType)}
            >
              {INPUT_TYPES.map(({ type, label }) => (
                <MenuItem key={type} value={type}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <FieldSelectContainer
              fieldCode={input.fieldCode}
              joinConditionId={smartViewEdition.features.join ? input.joinConditionId : null}
              i={i}
            />
            <div className='ml-auto flex items-center gap-1'>
              {canAddInput ? (
                <Tooltip title={t('config.app.form.extractedInputs.tooltip.addField')}>
                  <IconButton
                    size='small'
                    onClick={() =>
                      addItem({
                        index: i + 1,
                        newItem: getNewExtractedInput(),
                      })
                    }
                  >
                    <AddIcon fontSize='small' />
                  </IconButton>
                </Tooltip>
              ) : (
                <Tooltip title={t('common.config.freeEdition.singleInputOnly')}>
                  <div>
                    <IconButton size='small' disabled>
                      <AddIcon fontSize='small' />
                    </IconButton>
                  </div>
                </Tooltip>
              )}
              {extractedInputs.length > 1 && (
                <Tooltip title={t('config.app.form.extractedInputs.tooltip.deleteField')}>
                  <IconButton size='small' onClick={() => deleteItem(i)}>
                    <DeleteIcon fontSize='small' />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          </div>
          {input.fieldCode && (
            <div className='border-t border-gray-100 bg-gray-50/60 px-4 py-3'>
              <p className='mb-2 text-xs font-bold tracking-wide text-gray-500'>
                {t('config.app.form.extractedInputs.sectionTitle.defaultValue')}
              </p>
              <DefaultValueEditor input={input} index={i} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const Container: FC = () => {
  // React 19 optimized: Use Array.from with predictable pattern instead of Array.fill
  const skeletonCards = Array.from({ length: 3 }, (_, i) => (
    <div key={i} className='rounded-lg border border-gray-200 bg-white shadow-sm'>
      <div className='flex items-center gap-3 p-4'>
        <Skeleton variant='circular' width={28} height={28} />
        <Skeleton variant='rounded' width={200} height={56} />
        <Skeleton variant='rounded' width={350} height={56} />
        <div className='ml-auto flex gap-1'>
          <Skeleton variant='circular' width={24} height={24} />
          <Skeleton variant='circular' width={24} height={24} />
        </div>
      </div>
    </div>
  ));

  return (
    <div className='grid gap-3'>
      <Suspense fallback={<div className='grid gap-3'>{skeletonCards}</div>}>
        <Component />
      </Suspense>
    </div>
  );
};

export default Container;
