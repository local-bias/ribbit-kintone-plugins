import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { DesktopErrorBoundary } from './error-boundary';
import TabList from './tab-list';

export default function App() {
  return (
    <Provider store={store}>
      <DesktopErrorBoundary>
        <TabList />
      </DesktopErrorBoundary>
    </Provider>
  );
}
