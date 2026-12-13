import { PluginErrorBoundary as DesignSystemErrorBoundary } from '@repo/design-system';
import type { ReactNode } from 'react';
import config from '@/../plugin.config.mjs';

export function PluginErrorBoundary({ children }: { children: ReactNode }) {
  return <DesignSystemErrorBoundary config={config}>{children}</DesignSystemErrorBoundary>;
}
