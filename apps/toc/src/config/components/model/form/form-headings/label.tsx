import { TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionLabelAtom } from '@/config/states/plugin';

type Props = { index: number };

const Component: FC<Props> = ({ index }) => {
  const labelAtom = useMemo(() => getConditionLabelAtom(index), [index]);
  const [label, setLabel] = useAtom(labelAtom);

  return (
    <TextField
      size='sm'
      width='md'
      label='目次ラベル'
      placeholder='空欄時は元の名前を使用'
      value={label}
      onChange={(e) => setLabel(e.target.value)}
    />
  );
};

export default memo(Component);
