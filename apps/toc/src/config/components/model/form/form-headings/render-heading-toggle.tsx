import { Checkbox } from '@repo/design-system';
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
    <Checkbox
      checked={renderHeading}
      onCheckedChange={setRenderHeading}
      label={<span className='text-xs text-fg-muted'>スペースに見出しを表示</span>}
    />
  );
};

export default memo(Component);
