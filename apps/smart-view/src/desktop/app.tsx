import { Provider } from '@repo/jotai';
import type { FC } from 'react';
import { smartViewDesktopEdition } from '#edition-desktop';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { DesktopThemeProvider } from '@/lib/components/theme-provider';
import { store } from '@/lib/store';
import FieldSettingsDialog from './components/model/field-settings-dialog';
import Footer from './components/model/footer';
import Header from './components/model/header';
import IframeCreate from './components/model/iframe-create';
import Layout from './components/model/layout';
import NativeAddButtonReplacer from './components/model/native-add-button-replacer';
import View from './components/model/view';
import { DocumentIconSymbol } from './components/ui/document-icon';

const { AppIconSymbols, AppOverlays } = smartViewDesktopEdition;

const App: FC = () => {
  smartViewDesktopEdition.useInitializeJoinedData();

  return (
    <>
      <Layout className='🐸'>
        <Header />
        <View />
        <Footer />
      </Layout>
      <AppOverlays />
      <IframeCreate />
      <NativeAddButtonReplacer />
      <FieldSettingsDialog />
    </>
  );
};

const AppContainer: FC = () => (
  <Provider store={store}>
    <DocumentIconSymbol />
    <AppIconSymbols />
    <DesktopThemeProvider>
      <PluginErrorBoundary>
        <App />
      </PluginErrorBoundary>
    </DesktopThemeProvider>
  </Provider>
);

export default AppContainer;
