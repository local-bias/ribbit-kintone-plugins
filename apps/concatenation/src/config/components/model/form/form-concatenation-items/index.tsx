import { CollapsibleCard, IconButton, SelectField, Stack, Tooltip } from '@repo/design-system';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, useCallback } from 'react';
import { concatenationItemsState } from '@/config/states/plugin';
import { CONCATENATION_ITEM_TYPES } from '@/lib/plugin';
import { getConcatenationItemLabel } from './accordion-summary';
import FieldForm from './field';
import StringForm from './string';
import SubtableForm from './subtable';

const TYPE_OPTIONS = CONCATENATION_ITEM_TYPES.map(({ label, value }) => ({
  label,
  value,
}));

const Component: FC = () => {
  const items = useAtomValue(concatenationItemsState);

  const onRowAdd = useAtomCallback(
    useCallback((_, set, index: number) => {
      set(concatenationItemsState, (prev) =>
        produce(prev, (draft) => {
          draft.splice(index + 1, 0, {
            type: 'string',
            value: '',
            isOmittedIfPreviousEmpty: false,
            isOmittedIfNextEmpty: false,
          });
        })
      );
    }, [])
  );

  const onRowDelete = useAtomCallback(
    useCallback((_, set, index: number) => {
      set(concatenationItemsState, (prev) =>
        produce(prev, (draft) => {
          draft.splice(index, 1);
        })
      );
    }, [])
  );

  const onTypeChange = useAtomCallback(
    useCallback((_, set, index: number, value: Plugin.ConcatenationType) => {
      set(concatenationItemsState, (prev) =>
        produce(prev, (draft) => {
          const target = draft[index];
          if (!target) {
            return;
          }
          target.type = value;
          switch (target.type) {
            case 'string':
              target.value = '';
              target.isOmittedIfPreviousEmpty = false;
              break;
            case 'field':
              target.value = '';
              target.format = '';
              break;
            case 'subtable':
              target.value = '';
              target.columnField = '';
              target.separator = '\n';
              target.format = '';
              break;
          }
        })
      );
    }, [])
  );

  return (
    <Stack gap='sm'>
      {items.map((item, index) => (
        <CollapsibleCard
          // biome-ignore lint/suspicious/noArrayIndexKey: 結合要素スキーマに id がないため index を使用する
          key={index}
          title={getConcatenationItemLabel(item)}
          actions={
            <>
              <Tooltip content='結合設定を追加'>
                <IconButton size='sm' aria-label='結合設定を追加' onClick={() => onRowAdd(index)}>
                  <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
              {items.length > 1 && (
                <Tooltip content='この結合設定を削除'>
                  <IconButton
                    size='sm'
                    tone='destructive'
                    aria-label='この結合設定を削除'
                    onClick={() => onRowDelete(index)}
                  >
                    <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                  </IconButton>
                </Tooltip>
              )}
            </>
          }
        >
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-10'>
            <div className='sm:col-span-3'>
              <SelectField
                label='タイプ'
                options={TYPE_OPTIONS}
                value={item.type}
                width='full'
                onChange={(e) => onTypeChange(index, e.target.value as Plugin.ConcatenationType)}
              />
            </div>
            <StringForm item={item} index={index} />
            <FieldForm item={item} index={index} />
            <SubtableForm item={item} index={index} />
          </div>
        </CollapsibleCard>
      ))}
    </Stack>
  );
};

export default Component;
