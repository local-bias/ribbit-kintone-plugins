import { Checkbox, FormControlLabel } from '@mui/material';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, useMemo } from 'react';
import { getConditionRenderHeadingAtom, getConditionTargetTypeAtom } from '@/config/states/plugin';

type Props = {
  index: number;
};

const Component: FC<Props> = ({ index }) => {
  const targetTypeAtom = useMemo(() => getConditionTargetTypeAtom(index), [index]);
  const renderHeadingAtom = useMemo(() => getConditionRenderHeadingAtom(index), [index]);

  const targetType = useAtomValue(targetTypeAtom);
  const [renderHeading, setRenderHeading] = useAtom(renderHeadingAtom);

  if (targetType !== 'space') {
    return null;
  }

  return (
    <FormControlLabel
      sx={{ ml: 0 }}
      control={
        <Checkbox
          size='small'
          checked={renderHeading}
          onChange={(_, checked) => setRenderHeading(checked)}
        />
      }
      label={<span className='text-xs text-foreground/80'>スペースに見出しを表示</span>}
    />
  );
};

export default memo(Component);
