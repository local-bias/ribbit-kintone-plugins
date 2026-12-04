import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { Toaster } from 'sonner';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { ReconciliationDashboard } from './components/reconciliation-dashboard';

export default function ReconciliationApp() {
  return (
    <Provider store={store}>
      <PluginErrorBoundary>
        <ReconciliationDashboard />
        <Toaster position='bottom-right' richColors />
      </PluginErrorBoundary>
    </Provider>
  );
}
