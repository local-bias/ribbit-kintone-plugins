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
import { Suspense } from 'react';
import { ganttEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { ThemeProvider } from '@/components/theme-provider';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/model/sidebar';

export default function App() {
  return (
    <Suspense fallback={<LoaderWithLabel label='画面の描画を待機しています' />}>
      <Provider store={store}>
        <ThemeProvider>
          <PluginErrorBoundary>
            <PluginConfigProvider config={config}>
              {ganttEdition.id === 'oss' && <Notification />}
              <Suspense fallback={<LoaderWithLabel label='設定情報を取得しています' />}>
                <PluginLayout>
                  <Sidebar />
                  <PluginContent>
                    <PluginErrorBoundary>
                      <Form />
                    </PluginErrorBoundary>
                  </PluginContent>
                  <PluginBanner url={ganttEdition.bannerUrl} />
                  <Footer />
                </PluginLayout>
              </Suspense>
            </PluginConfigProvider>
          </PluginErrorBoundary>
        </ThemeProvider>
      </Provider>
      <iframe
        title='promotion'
        loading='lazy'
        src={URL_PROMOTION}
        style={{ border: 0, width: '100%', height: 64 }}
      />
    </Suspense>
  );
}
