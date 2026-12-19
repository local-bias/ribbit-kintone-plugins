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
import { bridgeEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { ThemeProvider } from '@/lib/components/theme-provider';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/sidebar';

function PluginConfigContent() {
  return (
    <>
      <Sidebar />
      <PluginContent>
        <PluginErrorBoundary>
          <Form />
        </PluginErrorBoundary>
      </PluginContent>
      <PluginBanner url={bridgeEdition.bannerUrl} />
      <Footer />
    </>
  );
}

export default function PluginConfigApp() {
  return (
    <Suspense fallback={<LoaderWithLabel label='画面の描画を待機しています' />}>
      <ThemeProvider>
        <Provider store={store}>
          <PluginErrorBoundary>
            <PluginConfigProvider config={config}>
              {bridgeEdition.id === 'oss' && <Notification />}
              <Suspense fallback={<LoaderWithLabel label='設定情報を取得しています' />}>
                <PluginLayout>
                  <PluginConfigContent />
                </PluginLayout>
              </Suspense>
            </PluginConfigProvider>
          </PluginErrorBoundary>
        </Provider>
      </ThemeProvider>
      <iframe
        title='promotion'
        loading='lazy'
        src={URL_PROMOTION}
        className='border-0 w-full h-16'
      />
    </Suspense>
  );
}
