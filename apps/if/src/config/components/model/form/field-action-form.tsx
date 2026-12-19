import {
  FieldCombobox,
  IconButton,
  Skeleton,
  Stack,
  TextareaField,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { getNewFieldAction } from '@/lib/plugin';

const fieldActionsAtom = getConditionPropertyAtom('fieldActions');

function FieldActionFormComponent() {
  const fields = useAtomValue(currentAppFieldsAtom);
  const fieldActions = useAtomValue(fieldActionsAtom);
  const { addItem, updateItem, deleteItem } = useArray(fieldActionsAtom);

  if (fieldActions.length === 0) {
    return (
      <div>
        <Tooltip content='入力アクションを追加する'>
          <IconButton
            size='sm'
            aria-label='入力アクションを追加'
            onClick={() => addItem({ index: 0, newItem: getNewFieldAction() })}
          >
            <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
          </IconButton>
        </Tooltip>
      </div>
    );
  }

  return (
    <Stack gap='md'>
      {fieldActions.map((action, i) => (
        <div key={action.id} className='flex flex-wrap items-start gap-2.5'>
          <FieldCombobox
            fields={fields}
            value={action.fieldCode}
            label='対象フィールド'
            width='md'
            onChange={(code) => updateItem({ index: i, newItem: { ...action, fieldCode: code } })}
          />
          <TextareaField
            label='入力する値'
            value={action.value}
            rows={1}
            width='md'
            helperText='TODAY / NOW（日付・日時・時刻）、LOGINUSER（ユーザー選択）、複数選択は改行区切り'
            onChange={(e) =>
              updateItem({ index: i, newItem: { ...action, value: e.target.value } })
            }
          />
          <div className='flex items-center gap-1 pt-1'>
            <Tooltip content='入力アクションを追加する'>
              <IconButton
                size='sm'
                aria-label='入力アクションを追加'
                onClick={() => addItem({ index: i + 1, newItem: getNewFieldAction() })}
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            <Tooltip content='この入力アクションを削除する'>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label='この入力アクションを削除'
                onClick={() => deleteItem(i)}
              >
                <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      ))}
    </Stack>
  );
}

function FieldActionFormPlaceholder() {
  return (
    <Stack gap='md'>
      {[0, 1].map((i) => (
        <div key={i} className='flex items-center gap-2.5'>
          <Skeleton width='md' height='input' />
          <Skeleton width='md' height='input' />
        </div>
      ))}
    </Stack>
  );
}

export default function FieldActionForm() {
  return (
    <Suspense fallback={<FieldActionFormPlaceholder />}>
      <FieldActionFormComponent />
    </Suspense>
  );
}
