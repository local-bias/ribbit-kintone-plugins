import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { Toaster } from 'sonner';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { ThemeProvider } from '@/components/theme-provider';
import { KanbanBoard } from './components/kanban-board';

export default function KanbanApp() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <PluginErrorBoundary>
          <KanbanBoard />
          <Toaster position='bottom-right' richColors />
        </PluginErrorBoundary>
      </ThemeProvider>
    </Provider>
  );
}
