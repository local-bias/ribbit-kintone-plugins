import { FieldCombobox, IconButton, Skeleton, Tooltip } from '@repo/design-system';
import { useArrayAtom } from '@repo/jotai';
import { useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { currentAppFieldsAtom } from '../../../states/kintone';

const fieldsAtom = getConditionPropertyAtom('fields');

const { handleItemAddAtom, handleItemDeleteAtom, handleItemUpdateAtom } = useArrayAtom(fieldsAtom);

function KintoneFormFieldSelectComponent() {
  const appFields = useAtomValue(currentAppFieldsAtom);
  const fields = useAtomValue(fieldsAtom);
  const addItem = useSetAtom(handleItemAddAtom);
  const deleteItem = useSetAtom(handleItemDeleteAtom);
  const updateItem = useSetAtom(handleItemUpdateAtom);

  return (
    <div className='flex flex-col gap-4'>
      {fields.map((value, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 文字列配列のため同一値（空文字含む）の行が存在し得る
        <div key={i} className='flex items-center gap-2'>
          <FieldCombobox
            fields={appFields}
            value={value}
            label={t('config.condition.fields.label')}
            width='lg'
            onChange={(code) => updateItem({ index: i, newItem: code })}
          />
          <Tooltip content={t('config.condition.fields.addTooltip')}>
            <IconButton
              size='sm'
              aria-label={t('config.condition.fields.addTooltip')}
              onClick={() => addItem({ newItem: '', index: i + 1 })}
            >
              <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
          {fields.length > 1 && (
            <Tooltip content={t('config.condition.fields.removeTooltip')}>
              <IconButton
                size='sm'
                tone='destructive'
                aria-label={t('config.condition.fields.removeTooltip')}
                onClick={() => deleteItem(i)}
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

function KintoneFormFieldSelectPlaceholder() {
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

export default function KintoneFormFieldSelect() {
  return (
    <Suspense fallback={<KintoneFormFieldSelectPlaceholder />}>
      <KintoneFormFieldSelectComponent />
    </Suspense>
  );
}
