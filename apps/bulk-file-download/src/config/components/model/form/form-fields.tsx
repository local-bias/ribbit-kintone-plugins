import { FieldCombobox, IconButton, Inline, Skeleton, Stack, Tooltip } from '@repo/design-system';
import { useArrayAtom } from '@repo/jotai';
import { useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import { fileFieldPropertiesAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const fieldCodesAtom = getConditionPropertyAtom('fieldCodes');

const { handleItemAddAtom, handleItemDeleteAtom, handleItemUpdateAtom } =
  useArrayAtom(fieldCodesAtom);

function FieldCodesFormComponent() {
  const fields = useAtomValue(fileFieldPropertiesAtom);
  const fieldCodes = useAtomValue(fieldCodesAtom);
  const addItem = useSetAtom(handleItemAddAtom);
  const deleteItem = useSetAtom(handleItemDeleteAtom);
  const updateItem = useSetAtom(handleItemUpdateAtom);

  return (
    <Stack gap='sm'>
      {fieldCodes.map((value, i) => (
        <Inline key={`${i}-${value}`} gap='xs' align='center' wrap={false}>
          <div className='min-w-0 flex-1 max-w-md'>
            <FieldCombobox
              fields={fields}
              value={value}
              label={t('config.fieldCodes.title')}
              onChange={(code) => updateItem({ index: i, newItem: code })}
            />
          </div>
          <Tooltip content={t('config.fieldCodes.addField')}>
            <IconButton
              aria-label={t('config.fieldCodes.addField')}
              tone='neutral'
              size='sm'
              onClick={() => addItem({ newItem: '', index: i + 1 })}
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </Tooltip>
          {fieldCodes.length > 1 && (
            <Tooltip content={t('config.fieldCodes.deleteField')}>
              <IconButton
                aria-label={t('config.fieldCodes.deleteField')}
                tone='destructive'
                size='sm'
                onClick={() => deleteItem(i)}
              >
                <Trash2 size={16} strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
          )}
        </Inline>
      ))}
    </Stack>
  );
}

function FieldCodesFormPlaceholder() {
  return (
    <Stack gap='sm'>
      {[0, 1, 2].map((i) => (
        <Inline key={i} gap='xs' align='center'>
          <Skeleton width='lg' height='input' />
        </Inline>
      ))}
    </Stack>
  );
}

export default function FieldCodesForm() {
  return (
    <Suspense fallback={<FieldCodesFormPlaceholder />}>
      <FieldCodesFormComponent />
    </Suspense>
  );
}
