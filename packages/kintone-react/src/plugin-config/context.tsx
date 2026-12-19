import type { PluginVersionMeta } from '@repo/utils';
import { createContext, type FC, type PropsWithChildren } from 'react';

export type PluginConfigWithMeta = PluginVersionMeta;

type Props = {
  config: PluginConfigWithMeta | null;
};

export const PluginConfigContext = createContext<Props>({ config: null });

export const PluginConfigProvider: FC<PropsWithChildren<Props>> = ({ children, config }) => {
  return <PluginConfigContext.Provider value={{ config }}>{children}</PluginConfigContext.Provider>;
};
