import {
  Alert,
  FieldCombobox,
  IconButton,
  SelectField,
  Skeleton,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai/hooks';
import { cn } from '@repo/utils';
import { useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { srcAppPropertiesState } from '@/config/states/kintone';
import { sortCriteriaAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';

const SORT_ORDER_OPTIONS = [
  { label: '昇順', value: 'asc' },
  { label: '降順', value: 'desc' },
] as const;

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

function SortCriteriaFormComponent() {
  const sortCriteria = useAtomValue(sortCriteriaAtom);
  const srcFields = useAtomValue(srcAppPropertiesState);
  const { addItem, deleteItem, updateItem } = useArray(sortCriteriaAtom);

  return (
    <div className='grid gap-3'>
      {sortCriteria.map((criteria, index) => (
        <div key={index} className='flex flex-wrap items-center gap-3'>
          <FieldCombobox
            fields={srcFields}
            label='対象フィールド'
            value={criteria.fieldCode}
            lang={fieldLang}
            width='lg'
            onChange={(fieldCode) => updateItem({ index, newItem: { ...criteria, fieldCode } })}
          />
          <SelectField
            label='並び順'
            value={criteria.order}
            options={SORT_ORDER_OPTIONS}
            width='sm'
            onChange={(event) => {
              updateItem({
                index,
                newItem: {
                  ...criteria,
                  order: event.currentTarget.value as (typeof SORT_ORDER_OPTIONS)[number]['value'],
                },
              });
            }}
          />
          <div className='flex shrink-0 items-center gap-1'>
            <Tooltip content='並び替え条件を追加する'>
              <IconButton
                size='sm'
                aria-label='並び替え条件を追加する'
                onClick={() =>
                  addItem({ index: index + 1, newItem: { fieldCode: '', order: 'asc' } })
                }
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            {sortCriteria.length > 1 && (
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

function SortCriteriaFormPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('grid gap-3', className)}>
      {[0, 1].map((i) => (
        <div key={i} className='flex items-center gap-3'>
          <Skeleton width='lg' height='input' />
          <Skeleton width='sm' height='input' />
        </div>
      ))}
    </div>
  );
}

function SortCriteriaForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <SortCriteriaFormPlaceholder className='opacity-50' />
          <div className='mt-3'>
            <Alert tone='destructive'>
              並び替え条件の取得に失敗しました:{' '}
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          </div>
        </div>
      )}
    >
      <Suspense fallback={<SortCriteriaFormPlaceholder />}>
        <SortCriteriaFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

export default SortCriteriaForm;
