import { ErrorBoundary } from '@repo/ui';
import type { PropsWithChildren } from 'react';
import config from '@/../plugin.config.mjs';

export function PluginErrorBoundary({ children }: PropsWithChildren) {
  return <ErrorBoundary config={config}>{children}</ErrorBoundary>;
}
