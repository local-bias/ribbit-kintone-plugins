import { FieldCombobox, IconButton, Skeleton, Tooltip } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { memo, Suspense } from 'react';
import { subtableFieldsAtom } from '../../../states/kintone';
import {
  handleAddFieldAtom,
  handleFieldChangeAtom,
  handleRemoveFieldAtom,
  ignoreFieldsAtom,
} from '../../../states/plugin';

const SUBTABLE_FILTER = ['SUBTABLE'] as const;

function FieldsFormContent() {
  const selectedFields = useAtomValue(ignoreFieldsAtom);
  const fields = useAtomValue(subtableFieldsAtom);
  const onFieldChange = useSetAtom(handleFieldChangeAtom);
  const addField = useSetAtom(handleAddFieldAtom);
  const removeField = useSetAtom(handleRemoveFieldAtom);

  return (
    <div className='flex flex-col gap-4'>
      {selectedFields.map((value, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 文字列配列のため同一値（空文字含む）の行が存在し得る
        <div key={i} className='flex items-center gap-2'>
          <FieldCombobox
            fields={fields}
            filterTypes={SUBTABLE_FILTER}
            value={value}
            label='対象フィールド'
            width='lg'
            onChange={(code) => onFieldChange({ rowIndex: i, value: code })}
          />
          <Tooltip content='フィールドを追加する'>
            <IconButton size='sm' aria-label='フィールドを追加する' onClick={() => addField(i)}>
              <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
          {selectedFields.length > 1 && (
            <Tooltip content='このフィールドを削除する'>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label='このフィールドを削除する'
                onClick={() => removeField(i)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </div>
  );
}

function Placeholder() {
  return (
    <div className='flex flex-col gap-4'>
      {['placeholder-1', 'placeholder-2', 'placeholder-3'].map((key) => (
        <div key={key} className='flex items-center gap-2'>
          <Skeleton width='lg' height='input' />
          <Skeleton width='sm' height='md' />
        </div>
      ))}
    </div>
  );
}

function FieldsForm() {
  return (
    <Suspense fallback={<Placeholder />}>
      <FieldsFormContent />
    </Suspense>
  );
}

export default memo(FieldsForm);
