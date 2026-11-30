import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { ThemeProvider } from '@/components/theme-provider';
import { GanttContainer } from './components/gantt-container';

export default function GanttApp() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <PluginErrorBoundary>
          <GanttContainer />
        </PluginErrorBoundary>
      </ThemeProvider>
    </Provider>
  );
}
