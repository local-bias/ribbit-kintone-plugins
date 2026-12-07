import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { PluginErrorBoundary } from '@/components/error-boundary';
import LauncherButton from './components/launcher-button';
import WizardModal from './components/wizard-modal';

export function DesktopApp() {
  return (
    <Provider store={store}>
      <PluginErrorBoundary>
        <LauncherButton />
        <WizardModal />
      </PluginErrorBoundary>
    </Provider>
  );
}
