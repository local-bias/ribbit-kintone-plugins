import { JotaiFieldSelect, useArray } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { Alert, IconButton, MenuItem, Skeleton, TextField, Tooltip } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { ErrorBoundary } from 'react-error-boundary';
import { srcAppPropertiesState } from '@/config/states/kintone';
import { sortCriteriaAtom } from '@/config/states/plugin';
import { cn } from '@/lib/utils';

const SortOrder = [
  { label: '昇順', value: 'asc' },
  { label: '降順', value: 'desc' },
] as const;

function SortCriteriaFormComponent() {
  const sortCriteria = useAtomValue(sortCriteriaAtom);
  const { addItem, deleteItem, updateItem } = useArray(sortCriteriaAtom);

  return (
    <div className='grid gap-4'>
      {sortCriteria.map((criteria, index) => (
        <div key={index} className='flex items-center gap-4'>
          <JotaiFieldSelect
            fieldPropertiesAtom={srcAppPropertiesState}
            label='対象フィールド'
            fieldCode={criteria.fieldCode}
            onChange={(fieldCode) => updateItem({ index, newItem: { ...criteria, fieldCode } })}
          />
          <TextField
            select
            label='並び順'
            value={criteria.order}
            onChange={(e) => {
              updateItem({
                index,
                newItem: {
                  ...criteria,
                  order: e.target.value as (typeof SortOrder)[number]['value'],
                },
              });
            }}
          >
            {SortOrder.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <Tooltip title='並び替え条件を追加する'>
            <IconButton
              size='small'
              onClick={() =>
                addItem({ index: index + 1, newItem: { fieldCode: '', order: 'asc' } })
              }
            >
              <AddIcon fontSize='small' fill='#0006' />
            </IconButton>
          </Tooltip>
          {sortCriteria.length > 1 && (
            <Tooltip title='この条件を削除する'>
              <IconButton size='small' onClick={() => deleteItem(index)}>
                <DeleteIcon fontSize='small' fill='#0006' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </div>
  );
}

function SortCriteriaFormPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('grid gap-4', className)}>
      {new Array(2).fill('').map((_, i) => (
        <div key={i} className='flex items-center gap-4'>
          <Skeleton variant='rounded' width={350} height={56} />
          <Skeleton variant='rounded' width={350} height={56} />
          <AddIcon fontSize='small' fill='#0006' />
          <DeleteIcon fontSize='small' fill='#0006' />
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
          <div className='absolute inset-0 w-full h-full p-8 grid place-items-center'>
            <Alert severity='error'>
              並び替え条件の取得に失敗しました:{' '}
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          </div>
        </div>
      )}
    >
      <SortCriteriaFormComponent />
    </ErrorBoundary>
  );
}

export default SortCriteriaForm;
