import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Alert, FieldCombobox, IconButton, Skeleton, Switch, Tooltip } from '@repo/design-system';
import { useArray } from '@repo/jotai/hooks';
import { cn } from '@repo/utils';
import { produce } from 'immer';
import { type Atom, type PrimitiveAtom, useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { MoveRight, Plus, Trash2 } from 'lucide-react';
import { Suspense, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { LANGUAGE } from '@/lib/global';
import { getNewCopy } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import SelectSrcFields from '../select-src-fields';

type Props = {
  appPropertiesAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  copiesAtom: PrimitiveAtom<PluginCondition['copies'] | PluginCondition['insubtableCopies']>;
};

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

function Component({ appPropertiesAtom, copiesAtom }: Props) {
  const copies = useAtomValue(copiesAtom);
  const dstFields = useAtomValue(appPropertiesAtom);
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
    <div className='flex flex-col gap-3'>
      {copies.map(({ from, to, disabled }, i) => (
        <div key={i} className='flex flex-wrap items-center gap-3'>
          <SelectSrcFields
            label='コピー元'
            fieldCode={from}
            width='md'
            onChange={(code) => onCopyFromChange(i, code)}
          />
          <MoveRight className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
          <FieldCombobox
            fields={dstFields}
            label='コピー先'
            value={to}
            lang={fieldLang}
            width='md'
            onChange={(code) => onCopyToChange(i, code)}
          />
          <div className='shrink-0 whitespace-nowrap'>
            <Switch
              checked={disabled}
              onCheckedChange={(checked) => onDisabledChange(i, checked)}
              label='編集を禁止する'
              size='sm'
            />
          </div>
          <div className='flex shrink-0 items-center gap-1'>
            <Tooltip content='コピー設定を追加する'>
              <IconButton
                size='sm'
                aria-label='コピー設定を追加する'
                onClick={() =>
                  addItem({
                    index: i + 1,
                    newItem: getNewCopy(),
                  })
                }
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            {copies.length > 1 && (
              <Tooltip content='このコピー設定を削除する'>
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label='このコピー設定を削除する'
                  onClick={() => deleteItem(i)}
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

function FormSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {[0, 1].map((key) => (
        <div key={key} className='flex items-center gap-3'>
          <Skeleton width='md' height='input' />
          <MoveRight className='size-4 shrink-0 text-fg-subtle' aria-hidden='true' />
          <Skeleton width='md' height='input' />
        </div>
      ))}
    </div>
  );
}

export default function ConditionCopiesForm(props: Props) {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <div className='relative'>
          <FormSkeleton className='opacity-50' />
          <div className='mt-3'>
            <Alert tone='destructive'>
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
