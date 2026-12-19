import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { SelectField, TextareaField, TextField } from '@repo/design-system';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, Suspense, useCallback } from 'react';
import { subtableFieldsAtom } from '@/config/states/kintone';
import { concatenationItemsState } from '@/config/states/plugin';
import { FORMATTABLE_FIELD_TYPES } from '@/lib/plugin';

type ContainerProps = { item: Plugin.Condition['concatenationItems'][number]; index: number };
type Props = { item: Plugin.ConcatenationItem.Subtable; index: number };

const Component: FC<Props> = ({ item, index }) => {
  const subtables = useAtomValue(subtableFieldsAtom);
  const selectedTable = subtables.find((table) => table.code === item.value);
  const columns = selectedTable ? Object.values(selectedTable.fields) : [];
  const selectedColumn = columns.find((column) => column.code === item.columnField);

  const subtableOptions =
    subtables.length === 0
      ? [{ value: '', label: 'テーブルが存在しません', disabled: true }]
      : [
          { value: '', label: '選択してください' },
          ...subtables.map((table) => ({
            value: table.code,
            label: table.label,
          })),
        ];

  const columnOptions = [
    { value: '', label: '選択してください' },
    ...columns.map((column) => ({
      value: column.code,
      label: column.label,
    })),
  ];

  const onTableChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: string) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'subtable') {
              return;
            }
            target.value = value;
            // テーブルを変更したら、列の選択状態をリセットする
            target.columnField = '';
          })
        ),
      []
    )
  );

  const onColumnChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: string) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'subtable') {
              return;
            }
            target.columnField = value;
          })
        ),
      []
    )
  );

  const onSeparatorChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: string) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'subtable') {
              return;
            }
            target.separator = value;
          })
        ),
      []
    )
  );

  const onFormatChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: string) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'subtable') {
              return;
            }
            target.format = value;
          })
        ),
      []
    )
  );

  return (
    <>
      <div className='sm:col-span-4'>
        <SelectField
          label='テーブル'
          options={subtableOptions}
          width='full'
          value={item.value}
          onChange={(e) => onTableChange(index, e.target.value)}
        />
      </div>
      <div className='sm:col-span-3'>
        <SelectField
          label='連結する列'
          options={columnOptions}
          width='full'
          disabled={!selectedTable}
          value={item.columnField}
          onChange={(e) => onColumnChange(index, e.target.value)}
        />
      </div>
      <div className='sm:col-span-3'>
        <TextareaField
          label='区切り文字'
          width='full'
          rows={1}
          value={item.separator}
          placeholder='改行 / 、 など'
          helperText='各行の値をこの文字で連結します(改行も入力可)'
          onChange={(e) => onSeparatorChange(index, e.target.value)}
        />
      </div>
      {selectedColumn &&
        FORMATTABLE_FIELD_TYPES.includes(selectedColumn.type as kintoneAPI.FieldPropertyType) && (
          <div className='sm:col-span-4'>
            <TextField
              label='フォーマット'
              width='full'
              value={item.format ?? ''}
              placeholder='yyyy-MM-dd'
              onChange={(e) => onFormatChange(index, e.target.value)}
            />
          </div>
        )}
    </>
  );
};

const Container: FC<ContainerProps> = (props) => {
  if (props.item.type !== 'subtable') {
    return null;
  }
  return (
    <Suspense>
      <Component {...(props as Props)} />
    </Suspense>
  );
};

export default Container;
