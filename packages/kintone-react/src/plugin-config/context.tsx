import type { PluginConfig } from '@konomi-app/kintone-utilities';
import { createContext, type FC, type PropsWithChildren } from 'react';

type Props = {
  config: PluginConfig | null;
};

export const PluginConfigContext = createContext<Props>({ config: null });

export const PluginConfigProvider: FC<PropsWithChildren<Props>> = ({ children, config }) => {
  return <PluginConfigContext.Provider value={{ config }}>{children}</PluginConfigContext.Provider>;
};
