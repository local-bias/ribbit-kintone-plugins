import { Provider, useAtomValue } from '@repo/jotai';
import { SnackbarProvider } from 'notistack';
import type { FC } from 'react';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { MUIThemeProvider } from '@/lib/components/theme-provider';
import { store } from '@/lib/store';
import { isLookupToggleActiveAtom } from '../lookup-toggle';
import { AttachmentPropsProvider } from './components/attachment-context';
import SearchDialog from './components/dialog';
import EventObserver from './components/event-observer';
import LookupButton from './components/lookup-button';
import LookupStatusBadge from './components/lookup-status-badge';

export type AttachmentProps = { conditionId: string; rowIndex?: number };

const ToggleGate: FC<{ conditionId: string; children: React.ReactNode }> = ({
  conditionId,
  children,
}) => {
  const isActive = useAtomValue(isLookupToggleActiveAtom(conditionId));

  if (!isActive) {
    return null;
  }

  return <>{children}</>;
};

const App: FC<AttachmentProps> = (props) => (
  <Provider store={store}>
    <MUIThemeProvider>
      <PluginErrorBoundary>
        <AttachmentPropsProvider {...props}>
          <ToggleGate conditionId={props.conditionId}>
            <LookupStatusBadge />
            <SnackbarProvider
              maxSnack={3}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
              <EventObserver />
              <LookupButton />
              <SearchDialog />
            </SnackbarProvider>
          </ToggleGate>
        </AttachmentPropsProvider>
      </PluginErrorBoundary>
    </MUIThemeProvider>
  </Provider>
);

export default App;
