import { LoaderWithLabel } from '@konomi-app/ui-react';
import { Provider } from '@repo/jotai';
import {
  Notification,
  PluginBanner,
  PluginConfigProvider,
  PluginContent,
  PluginLayout,
} from '@repo/kintone-react';
import { type FC, Suspense } from 'react';
import config from '@/../plugin.config.mjs';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { MUIThemeProvider } from '@/lib/components/theme-provider';
import { URL_BANNER, URL_PROMOTION } from '@/lib/constants';
import { store } from '@/lib/store';
import { ConfigErrorAlert } from './components/config-error-alert';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/sidebar';
import WarningList from './components/warning-list';

const App: FC = () => {
  return (
    <>
      <Sidebar />
      <PluginContent>
        <ConfigErrorAlert />
        <PluginErrorBoundary>
          <Form />
        </PluginErrorBoundary>
      </PluginContent>
      <PluginBanner url={URL_BANNER} />
      <Footer />
    </>
  );
};

const AppContainer: FC = () => (
  <Provider store={store}>
    <Suspense fallback={<LoaderWithLabel label='画面の描画を待機しています' />}>
      <MUIThemeProvider>
        <PluginErrorBoundary>
          <PluginConfigProvider config={config}>
            <Notification />
            <Suspense fallback={<LoaderWithLabel label='設定情報を取得しています' />}>
              <PluginLayout>
                <App />
              </PluginLayout>
            </Suspense>
          </PluginConfigProvider>
        </PluginErrorBoundary>
      </MUIThemeProvider>
      <iframe
        title='promotion'
        loading='lazy'
        src={URL_PROMOTION}
        className='border-0 w-full h-16'
      />
      <WarningList />
    </Suspense>
  </Provider>
);

export default AppContainer;
