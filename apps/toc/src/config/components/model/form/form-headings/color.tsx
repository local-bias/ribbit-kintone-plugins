import { ColorField } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionColorAtom } from '@/config/states/plugin';
import { DEFAULT_COLOR } from '@/lib/constants';

type Props = { index: number };

const Component: FC<Props> = ({ index }) => {
  const colorAtom = useMemo(() => getConditionColorAtom(index), [index]);
  const color = useAtomValue(colorAtom);
  const setColor = useSetAtom(colorAtom);

  return (
    <ColorField
      size='sm'
      width='sm'
      label='色'
      value={color || DEFAULT_COLOR}
      onValueChange={setColor}
    />
  );
};

export default memo(Component);
