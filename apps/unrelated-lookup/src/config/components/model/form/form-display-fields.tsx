import { Alert, IconButton, Skeleton, SortableList, Tooltip } from '@repo/design-system';
import { useArray } from '@repo/jotai/hooks';
import { cn } from '@repo/utils';
import { useAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { type FC, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { displayFieldsAtom } from '../../../states/plugin';
import SelectSrcFields from './select-src-fields';

const Component: FC = () => {
  const [displayFields, setDisplayFields] = useAtom(displayFieldsAtom);
  const { addItem, deleteItem, updateItem } = useArray(displayFieldsAtom);

  const deletable = displayFields.length > 1;

  return (
    <SortableList
      items={displayFields}
      onReorder={setDisplayFields}
      dragHandleLabel='表示フィールドを並べ替え'
      gap='sm'
      renderItem={({ item, index, dragHandle }) => (
        <div className='flex items-center gap-3'>
          {dragHandle}
          <SelectSrcFields
            label='表示するフィールド'
            fieldCode={item.fieldCode}
            onChange={(code) => updateItem({ index, newItem: { ...item, fieldCode: code } })}
            disabled={item.isLookupField}
          />
          <div className='flex shrink-0 items-center gap-1'>
            <Tooltip content='表示フィールドを追加する'>
              <IconButton
                size='sm'
                aria-label='表示フィールドを追加する'
                onClick={() =>
                  addItem({
                    index: index + 1,
                    newItem: { id: nanoid(), fieldCode: '', isLookupField: false },
                  })
                }
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            {!item.isLookupField && deletable && (
              <Tooltip content='この表示フィールドを削除する'>
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label='この表示フィールドを削除する'
                  onClick={() => deleteItem(index)}
                >
                  <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        </div>
      )}
    />
  );
};

function FormDisplayFieldsPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {[0, 1, 2].map((i) => (
        <div key={i} className='flex items-center gap-3'>
          <Skeleton width='lg' height='input' />
        </div>
      ))}
    </div>
  );
}

const DisplayFieldsForm: FC = () => {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <FormDisplayFieldsPlaceholder className='opacity-50' />
          <div className='mt-3'>
            <Alert tone='destructive'>
              フィールド情報の取得に失敗しました:{' '}
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          </div>
        </div>
      )}
    >
      <Suspense fallback={<FormDisplayFieldsPlaceholder />}>
        <Component />
      </Suspense>
    </ErrorBoundary>
  );
};

export default DisplayFieldsForm;
