import { PluginConfigResetButton } from '@repo/kintone-react';
import { useSetAtom } from 'jotai';
import { type FC, memo } from 'react';
import { handlePluginConfigResetAtom } from '../../../states/plugin';

const Component: FC = () => {
  const reset = useSetAtom(handlePluginConfigResetAtom);
  return <PluginConfigResetButton reset={reset} />;
};

export default memo(Component);
