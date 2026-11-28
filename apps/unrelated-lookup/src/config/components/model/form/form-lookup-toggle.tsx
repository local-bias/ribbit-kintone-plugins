import { JotaiFieldSelect, useArray } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Alert,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { eagerAtom } from 'jotai-eager';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { dstAppPropertiesState } from '@/config/states/kintone';
import { lookupToggleRulesAtom } from '@/config/states/plugin';
import { cn } from '@/lib/utils';
import type { LookupToggleOperator } from '@/schema/plugin-config';

const OPERATOR_OPTIONS: { value: LookupToggleOperator; label: string }[] = [
  { value: 'equal', label: '等しい' },
  { value: 'notEqual', label: '等しくない' },
  { value: 'contains', label: '含む' },
  { value: 'notContains', label: '含まない' },
];

/**
 * ルックアップ有効・無効の動的切替に使用するフィールドを絞り込むAtom
 * 文字列1行、ドロップダウン、ラジオボタン、チェックボックス等を対象にする
 */
const lookupToggleFieldPropertiesAtom = eagerAtom((get) => {
  const properties = get(dstAppPropertiesState);
  return properties.filter(
    (field) =>
      field.type === 'SINGLE_LINE_TEXT' ||
      field.type === 'NUMBER' ||
      field.type === 'RADIO_BUTTON' ||
      field.type === 'DROP_DOWN' ||
      field.type === 'CHECK_BOX' ||
      field.type === 'MULTI_LINE_TEXT' ||
      field.type === 'RICH_TEXT'
  );
});

function LookupToggleFormComponent() {
  const rules = useAtomValue(lookupToggleRulesAtom);
  const { addItem, updateItem, deleteItem } = useArray(lookupToggleRulesAtom);

  return (
    <div className='grid gap-4'>
      {rules.map((rule, index) => (
        <div key={index} className='flex items-center gap-4'>
          <JotaiFieldSelect
            fieldPropertiesAtom={lookupToggleFieldPropertiesAtom}
            label='フィールド'
            fieldCode={rule.fieldCode}
            onChange={(fieldCode) => updateItem({ index, newItem: { ...rule, fieldCode } })}
          />
          <FormControl size='small' sx={{ minWidth: 160 }}>
            <InputLabel>演算子</InputLabel>
            <Select
              label='演算子'
              value={rule.operator}
              onChange={(e) =>
                updateItem({
                  index,
                  newItem: { ...rule, operator: e.target.value as LookupToggleOperator },
                })
              }
            >
              {OPERATOR_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label='値'
            size='small'
            value={rule.value}
            onChange={(e) => updateItem({ index, newItem: { ...rule, value: e.target.value } })}
            sx={{ minWidth: 200 }}
          />
          <Tooltip title='条件を追加する'>
            <IconButton
              size='small'
              onClick={() =>
                addItem({
                  index: index + 1,
                  newItem: {
                    fieldCode: '',
                    operator: 'equal',
                    value: '',
                  },
                })
              }
            >
              <AddIcon fontSize='small' />
            </IconButton>
          </Tooltip>
          {rules.length > 1 && (
            <Tooltip title='この条件を削除する'>
              <IconButton size='small' onClick={() => deleteItem(index)}>
                <DeleteIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </div>
  );
}

function LookupToggleFormPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {new Array(1).fill('').map((_, i) => (
        <div key={i} className='flex items-center gap-4'>
          <Skeleton variant='rounded' width={250} height={40} />
          <Skeleton variant='rounded' width={160} height={40} />
          <Skeleton variant='rounded' width={200} height={40} />
        </div>
      ))}
    </div>
  );
}

export default function LookupToggleForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <LookupToggleFormPlaceholder className='opacity-50' />
          <div className='absolute inset-0 w-full h-full p-8 grid place-items-center'>
            <Alert severity='error'>
              フィールド情報の取得に失敗しました:{' '}
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          </div>
        </div>
      )}
    >
      <Suspense fallback={<LookupToggleFormPlaceholder />}>
        <LookupToggleFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}
