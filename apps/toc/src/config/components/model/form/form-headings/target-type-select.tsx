import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionTargetTypeAtom } from '@/config/states/plugin';
import type { HeadingTargetType } from '@/schema/plugin-config';

type Props = {
  index: number;
};

const isHeadingTargetType = (value: string): value is HeadingTargetType =>
  value === 'group' || value === 'label' || value === 'space';

const Component: FC<Props> = ({ index }) => {
  const targetTypeAtom = useMemo(() => getConditionTargetTypeAtom(index), [index]);
  const [targetType, setTargetType] = useAtom(targetTypeAtom);

  return (
    <SelectField
      size='sm'
      width='sm'
      label='対象種別'
      value={targetType}
      onChange={(e) => {
        const value = e.target.value;
        if (isHeadingTargetType(value)) {
          setTargetType(value);
        }
      }}
      options={[
        { value: 'group', label: 'グループ' },
        { value: 'label', label: 'ラベル' },
        { value: 'space', label: 'スペース' },
      ]}
    />
  );
};

export default memo(Component);
