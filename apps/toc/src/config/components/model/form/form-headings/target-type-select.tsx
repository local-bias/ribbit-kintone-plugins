import { FormControl, InputLabel, MenuItem, Select } from '@mui/material';
import { useAtom } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionTargetTypeAtom } from '@/config/states/plugin';
import type { HeadingTargetType } from '@/schema/plugin-config';

type Props = {
  index: number;
};

const Component: FC<Props> = ({ index }) => {
  const targetTypeAtom = useMemo(() => getConditionTargetTypeAtom(index), [index]);
  const [targetType, setTargetType] = useAtom(targetTypeAtom);

  return (
    <FormControl sx={{ width: '140px' }} size='small'>
      <InputLabel>対象種別</InputLabel>
      <Select
        value={targetType}
        label='対象種別'
        onChange={(e) => setTargetType(e.target.value as HeadingTargetType)}
      >
        <MenuItem value='group'>グループ</MenuItem>
        <MenuItem value='label'>ラベル</MenuItem>
        <MenuItem value='space'>スペース</MenuItem>
      </Select>
    </FormControl>
  );
};

export default memo(Component);
