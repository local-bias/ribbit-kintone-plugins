import {
  Alert,
  FieldCombobox,
  IconButton,
  SelectField,
  Skeleton,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai/hooks';
import { cn } from '@repo/utils';
import { useAtomValue } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { dstAppPropertiesState } from '@/config/states/kintone';
import { lookupToggleRulesAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import type { LookupToggleOperator } from '@/schema/plugin-config';

const OPERATOR_OPTIONS: { value: LookupToggleOperator; label: string }[] = [
  { value: 'equal', label: '等しい' },
  { value: 'notEqual', label: '等しくない' },
  { value: 'contains', label: '含む' },
  { value: 'notContains', label: '含まない' },
];

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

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
  const fields = useAtomValue(lookupToggleFieldPropertiesAtom);
  const rules = useAtomValue(lookupToggleRulesAtom);
  const { addItem, updateItem, deleteItem } = useArray(lookupToggleRulesAtom);

  return (
    <div className='grid gap-3'>
      {rules.map((rule, index) => (
        <div key={index} className='flex flex-wrap items-center gap-3'>
          <FieldCombobox
            fields={fields}
            label='フィールド'
            value={rule.fieldCode}
            lang={fieldLang}
            width='md'
            onChange={(fieldCode) => updateItem({ index, newItem: { ...rule, fieldCode } })}
          />
          <SelectField
            label='演算子'
            value={rule.operator}
            options={OPERATOR_OPTIONS}
            width='sm'
            onChange={(event) =>
              updateItem({
                index,
                newItem: { ...rule, operator: event.currentTarget.value as LookupToggleOperator },
              })
            }
          />
          <TextField
            label='値'
            value={rule.value}
            width='md'
            onChange={(event) =>
              updateItem({ index, newItem: { ...rule, value: event.currentTarget.value } })
            }
          />
          <div className='flex shrink-0 items-center gap-1'>
            <Tooltip content='条件を追加する'>
              <IconButton
                size='sm'
                aria-label='条件を追加する'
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
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            {rules.length > 1 && (
              <Tooltip content='この条件を削除する'>
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label='この条件を削除する'
                  onClick={() => deleteItem(index)}
                >
                  <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function LookupToggleFormPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className='flex items-center gap-3'>
        <Skeleton width='md' height='input' />
        <Skeleton width='sm' height='input' />
        <Skeleton width='md' height='input' />
      </div>
    </div>
  );
}

export default function LookupToggleForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <LookupToggleFormPlaceholder className='opacity-50' />
          <div className='mt-3'>
            <Alert tone='destructive'>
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
