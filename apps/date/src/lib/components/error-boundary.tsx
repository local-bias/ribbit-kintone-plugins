import { PluginErrorBoundary as DesignSystemErrorBoundary } from '@repo/design-system';
import type { PropsWithChildren } from 'react';
import config from '@/../plugin.config.mjs';

export function PluginErrorBoundary({ children }: PropsWithChildren) {
  return <DesignSystemErrorBoundary config={config}>{children}</DesignSystemErrorBoundary>;
}
