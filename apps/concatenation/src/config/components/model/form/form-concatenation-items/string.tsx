import { SwitchRow, TextareaField } from '@repo/design-system';
import { produce } from 'immer';
import { useAtomCallback } from 'jotai/utils';
import { type FC, useCallback } from 'react';
import { concatenationItemsState } from '@/config/states/plugin';

type ContainerProps = { item: Plugin.Condition['concatenationItems'][number]; index: number };
type Props = { item: Plugin.ConcatenationItem.String; index: number };

const Component: FC<Props> = ({ item, index }) => {
  const onStringChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: string) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'string') {
              return;
            }
            target.value = value;
          })
        ),
      []
    )
  );

  const onOmittedIfPreviousEmptyChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: boolean) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'string') {
              return;
            }
            target.isOmittedIfPreviousEmpty = value;
          })
        ),
      []
    )
  );

  const onOmittedIfNextEmptyChange = useAtomCallback(
    useCallback(
      (_, set, itemIndex: number, value: boolean) =>
        set(concatenationItemsState, (prev) =>
          produce(prev, (draft) => {
            const target = draft[itemIndex];
            if (target?.type !== 'string') {
              return;
            }
            target.isOmittedIfNextEmpty = value;
          })
        ),
      []
    )
  );

  return (
    <>
      <div className='sm:col-span-7'>
        <TextareaField
          label='文字列'
          width='full'
          rows={1}
          value={item.value}
          onChange={(e) => onStringChange(index, e.target.value)}
        />
      </div>
      {index !== 0 && (
        <div className='sm:col-span-10'>
          <SwitchRow
            checked={item.isOmittedIfPreviousEmpty}
            label='直前のフィールドの値が空の場合は出力しない'
            onCheckedChange={(checked) => onOmittedIfPreviousEmptyChange(index, checked)}
          />
        </div>
      )}
      <div className='sm:col-span-10'>
        <SwitchRow
          checked={item.isOmittedIfNextEmpty}
          label='直後のフィールドの値が空の場合は出力しない'
          onCheckedChange={(checked) => onOmittedIfNextEmptyChange(index, checked)}
        />
      </div>
    </>
  );
};

const Container: FC<ContainerProps> = (props) => {
  if (props.item.type !== 'string') {
    return null;
  }
  return <Component {...(props as Props)} />;
};

export default Container;
