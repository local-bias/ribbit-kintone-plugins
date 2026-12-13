import { ToastViewport } from '@repo/design-system';
import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { t } from '@/lib/i18n';
import { KanbanBoard } from './components/kanban-board';

export default function KanbanApp() {
  return (
    <Provider store={store}>
      <PluginErrorBoundary>
        <KanbanBoard />
        <ToastViewport closeLabel={t('desktop.close')} />
      </PluginErrorBoundary>
    </Provider>
  );
}
