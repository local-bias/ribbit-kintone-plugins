import { TextField } from '@mui/material';
import { useAtom } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionLabelAtom } from '@/config/states/plugin';

type Props = { index: number };

const Component: FC<Props> = ({ index }) => {
  const labelAtom = useMemo(() => getConditionLabelAtom(index), [index]);
  const [label, setLabel] = useAtom(labelAtom);

  return (
    <TextField
      size='small'
      sx={{ width: '240px' }}
      label='目次ラベル'
      placeholder='空欄時は元の名前を使用'
      variant='outlined'
      color='primary'
      value={label}
      onChange={(e) => setLabel(e.target.value)}
    />
  );
};

export default memo(Component);
