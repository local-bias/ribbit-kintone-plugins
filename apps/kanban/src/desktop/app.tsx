import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { KanbanBoard } from './components/kanban-board';

export default function KanbanApp() {
  return (
    <Provider store={store}>
      <PluginErrorBoundary>
        <KanbanBoard />
      </PluginErrorBoundary>
    </Provider>
  );
}
