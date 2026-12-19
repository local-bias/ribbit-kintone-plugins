import { ColorField, IconButton, Stack, Tooltip } from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import type { FC } from 'react';
import { colorsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';

const Component: FC = () => {
  const colors = useAtomValue(colorsAtom);
  const { addItem, deleteItem, updateItem } = useArray(colorsAtom);

  return (
    <Stack gap='sm'>
      {colors.map((color, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: カラーパレット配列はインデックスで追加・更新・削除する
        <div key={i} className='flex items-start gap-3'>
          <ColorField
            label={t('config.form.colorLabel', String(i + 1))}
            value={color}
            width='sm'
            onValueChange={(nextColor) => updateItem({ index: i, newItem: nextColor })}
          />
          <div className='flex items-center gap-1 pt-2'>
            <Tooltip content={t('config.form.addColor')}>
              <IconButton
                size='sm'
                aria-label={t('config.form.addColor')}
                onClick={() => addItem({ newItem: '#ffffff', index: i + 1 })}
              >
                <Plus className='size-4' />
              </IconButton>
            </Tooltip>
            {colors.length > 1 && (
              <Tooltip content={t('config.form.deleteColor')}>
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label={t('config.form.deleteColor')}
                  onClick={() => deleteItem(i)}
                >
                  <Trash2 className='size-4' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        </div>
      ))}
    </Stack>
  );
};

export default Component;
