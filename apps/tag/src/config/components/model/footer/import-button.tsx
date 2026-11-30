import { loadingAtom } from '@repo/jotai';
import { PluginConfigImportButton } from '@repo/kintone-react';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, memo } from 'react';
import { importPluginConfigAtom } from '../../../states/plugin';

const Component: FC = () => {
  const importConfig = useSetAtom(importPluginConfigAtom);
  const loading = useAtomValue(loadingAtom);

  return <PluginConfigImportButton onImportButtonClick={importConfig} loading={loading} />;
};

export default memo(Component);
