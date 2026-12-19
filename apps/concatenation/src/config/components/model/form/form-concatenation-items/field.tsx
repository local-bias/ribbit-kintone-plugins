import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { FieldCombobox, NullableNumberField, SwitchRow, TextField } from '@repo/design-system';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, Suspense, useCallback } from 'react';
import { currentAppFormFieldsAtom } from '@/config/states/kintone';
import { concatenationItemsState } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { FORMATTABLE_FIELD_TYPES, NUMBER_FORMATTABLE_FIELD_TYPES } from '@/lib/plugin';

type ContainerProps = { item: Plugin.Condition['concatenationItems'][number]; index: number };
type Props = { item: Plugin.ConcatenationItem.Field; index: number };

const Component: FC<Props> = ({ item, index }) => {
  const appFields = useAtomValue(currentAppFormFieldsAtom);

  const field = appFields.find((f) => f.code === item.value);

  const onFieldChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: string) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'field') {
              return;
            }
            target.value = value;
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
            if (target?.type !== 'field') {
              return;
            }
            target.format = value;
          })
        ),
      []
    )
  );

  const onNumberFormatChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, patch: Partial<Plugin.ConcatenationItem.NumberFormat>) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'field') {
              return;
            }
            target.numberFormat = { ...target.numberFormat, ...patch };
          })
        ),
      []
    )
  );

  const numberFormat = item.numberFormat ?? {};

  return (
    <>
      <div className='sm:col-span-4'>
        <FieldCombobox
          label='フィールド'
          fields={appFields}
          value={item.value}
          lang={LANGUAGE === 'en' ? 'en' : 'ja'}
          width='full'
          onChange={(code) => onFieldChange(index, code)}
        />
      </div>
      {field && FORMATTABLE_FIELD_TYPES.includes(field.type as kintoneAPI.FieldPropertyType) && (
        <div className='sm:col-span-3'>
          <TextField
            label='フォーマット'
            width='full'
            value={item.format ?? ''}
            placeholder='yyyy-MM-dd'
            onChange={(e) => onFormatChange(index, e.target.value)}
          />
        </div>
      )}
      {field &&
        NUMBER_FORMATTABLE_FIELD_TYPES.includes(field.type as kintoneAPI.FieldPropertyType) && (
          <>
            <div className='sm:col-span-10'>
              <SwitchRow
                checked={numberFormat.useGrouping ?? false}
                label='3桁ごとに桁区切り(,)を付ける'
                onCheckedChange={(checked) => onNumberFormatChange(index, { useGrouping: checked })}
              />
            </div>
            <div className='sm:col-span-3'>
              <NullableNumberField
                label='小数桁数'
                width='full'
                value={numberFormat.decimalDigits ?? null}
                placeholder='指定なし'
                helperText='空欄で元の値のまま'
                min={0}
                max={20}
                onValueChange={(decimalDigits) => onNumberFormatChange(index, { decimalDigits })}
              />
            </div>
            <div className='sm:col-span-3'>
              <TextField
                label='接頭辞'
                width='full'
                value={numberFormat.prefix ?? ''}
                placeholder='¥ など'
                onChange={(e) => onNumberFormatChange(index, { prefix: e.target.value })}
              />
            </div>
            <div className='sm:col-span-3'>
              <TextField
                label='接尾辞'
                width='full'
                value={numberFormat.suffix ?? ''}
                placeholder='円 など'
                onChange={(e) => onNumberFormatChange(index, { suffix: e.target.value })}
              />
            </div>
          </>
        )}
    </>
  );
};

const Container: FC<ContainerProps> = (props) => {
  if (props.item.type !== 'field') {
    return null;
  }
  return (
    <Suspense>
      <Component {...(props as Props)} />
    </Suspense>
  );
};

export default Container;
