import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { JotaiFieldSelect, useArray } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DeleteIcon from '@mui/icons-material/Delete';
import { Alert, FormControlLabel, IconButton, Skeleton, Switch, Tooltip } from '@mui/material';
import { type Atom, type PrimitiveAtom, useAtomValue } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import { produce } from 'immer';
import { MoveRight } from 'lucide-react';
import { Suspense, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { getNewCopy } from '@/lib/plugin';
import { cn } from '@/lib/utils';
import type { PluginCondition } from '@/schema/plugin-config';
import SelectSrcFields from '../select-src-fields';

type Props = {
  appPropertiesAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  copiesAtom: PrimitiveAtom<PluginCondition['copies'] | PluginCondition['insubtableCopies']>;
};

function Component({ appPropertiesAtom, copiesAtom }: Props) {
  const copies = useAtomValue(copiesAtom);
  const { addItem, deleteItem } = useArray(copiesAtom);

  const onCopyFromChange = useAtomCallback(
    useCallback(
      (_, set, rowIndex: number, value: string) => {
        set(copiesAtom, (current) =>
          produce(current, (draft) => {
            const row = draft[rowIndex];
            if (!row) {
              return;
            }
            row.from = value;
          })
        );
      },
      [copiesAtom]
    )
  );

  const onCopyToChange = useAtomCallback(
    useCallback(
      (_, set, rowIndex: number, value: string) => {
        set(copiesAtom, (current) =>
          produce(current, (draft) => {
            const row = draft[rowIndex];
            if (!row) {
              return;
            }
            row.to = value;
          })
        );
      },
      [copiesAtom]
    )
  );

  const onDisabledChange = useAtomCallback(
    useCallback(
      (_, set, rowIndex: number, value: boolean) => {
        set(copiesAtom, (current) =>
          produce(current, (draft) => {
            const row = draft[rowIndex];
            if (!row) {
              return;
            }
            row.disabled = value;
          })
        );
      },
      [copiesAtom]
    )
  );

  return (
    <div className='flex flex-col gap-4'>
      {copies.map(({ from, to, disabled }, i) => (
        <div key={i} className='flex items-center gap-4'>
          <SelectSrcFields
            label='コピー元'
            fieldCode={from}
            onChange={(code) => onCopyFromChange(i, code)}
          />
          <MoveRight className='w-4 h-4' />
          <JotaiFieldSelect
            sx={{ width: 300 }}
            label='コピー先'
            fieldPropertiesAtom={appPropertiesAtom}
            fieldCode={to}
            onChange={(code) => onCopyToChange(i, code)}
          />
          <FormControlLabel
            sx={{ whiteSpace: 'nowrap', mr: 0 }}
            control={
              <Switch checked={disabled} onChange={(_, checked) => onDisabledChange(i, checked)} />
            }
            label='編集を禁止する'
          />
          <Tooltip title='コピー設定を追加する'>
            <IconButton
              size='small'
              onClick={() =>
                addItem({
                  index: i + 1,
                  newItem: getNewCopy(),
                })
              }
            >
              <AddIcon fontSize='small' />
            </IconButton>
          </Tooltip>
          <Tooltip title='このコピー設定を削除する'>
            <IconButton
              size='small'
              onClick={() => deleteItem(i)}
              disabled={copies.length <= 1}
              className={cn({
                'opacity-0 pointer-events-none': copies.length <= 1,
              })}
            >
              <DeleteIcon fontSize='small' />
            </IconButton>
          </Tooltip>
        </div>
      ))}
    </div>
  );
}

function FormSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className='flex items-center gap-2'>
        <Skeleton variant='rounded' width={350} height={56} />
        <ArrowForwardIcon />
        <Skeleton variant='rounded' width={350} height={56} />
        <AddIcon fontSize='small' />
      </div>
      <div className='flex items-center gap-2'>
        <Skeleton variant='rounded' width={350} height={56} />
        <ArrowForwardIcon />
        <Skeleton variant='rounded' width={350} height={56} />
        <AddIcon fontSize='small' />
      </div>
    </div>
  );
}

export default function ConditionCopiesForm(props: Props) {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <FormSkeleton className='opacity-50' />
          <div className='absolute inset-0 w-full h-full p-8 grid place-items-center'>
            <Alert severity='error'>
              フィールド情報の取得に失敗しました:{' '}
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          </div>
        </div>
      )}
    >
      <Suspense fallback={<FormSkeleton />}>
        <Component {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
