import { TextField } from '@mui/material';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionColorAtom } from '@/config/states/plugin';
import { DEFAULT_COLOR } from '@/lib/static';

type Props = { index: number };

const Component: FC<Props> = ({ index }) => {
  const colorAtom = useMemo(() => getConditionColorAtom(index), [index]);
  const color = useAtomValue(colorAtom);
  const setColor = useSetAtom(colorAtom);

  return (
    <TextField
      type='color'
      size='small'
      sx={{ width: '100px' }}
      label='色'
      variant='outlined'
      color='primary'
      value={color || DEFAULT_COLOR}
      onChange={(e) => setColor(e.target.value)}
    />
  );
};

export default memo(Component);
