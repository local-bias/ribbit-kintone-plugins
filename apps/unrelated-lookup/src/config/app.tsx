import { URL_PROMOTION } from '@repo/constants';
import { store } from '@repo/jotai';
import {
  Notification,
  PluginBanner,
  PluginConfigProvider,
  PluginContent,
  PluginLayout,
} from '@repo/kintone-react';
import { LoaderWithLabel } from '@repo/ui';
import { Provider } from 'jotai';
import { type FC, Suspense } from 'react';
import { lookupEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { MUIThemeProvider } from '@/lib/components/theme-provider';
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
      <PluginBanner url={lookupEdition.bannerUrl} />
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
            {lookupEdition.id === 'oss' && <Notification />}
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
