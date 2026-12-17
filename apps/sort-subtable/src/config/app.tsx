import { URL_BANNER, URL_PROMOTION } from '@repo/constants';
import { store } from '@repo/jotai';
import { PluginBanner, PluginContent, PluginLayout } from '@repo/kintone-react';
import { PluginThemeProvider } from '@repo/plugin/react';
import { LoaderWithLabel } from '@repo/ui';
import { Provider } from 'jotai';
import { SnackbarProvider } from 'notistack';
import { type FC, Suspense } from 'react';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import Footer from './components/model/footer';
import Form from './components/model/form';

const Component: FC = () => (
  <Suspense fallback={<LoaderWithLabel label='画面の描画を待機しています' />}>
    <Provider store={store}>
      <PluginThemeProvider>
        <PluginErrorBoundary>
          <SnackbarProvider maxSnack={1}>
            <Suspense fallback={<LoaderWithLabel label='設定情報を取得しています' />}>
              <PluginLayout singleCondition>
                <PluginContent>
                  <PluginErrorBoundary>
                    <Form />
                  </PluginErrorBoundary>
                </PluginContent>
                <PluginBanner url={URL_BANNER} />
                <Footer />
              </PluginLayout>
            </Suspense>
          </SnackbarProvider>
        </PluginErrorBoundary>
      </PluginThemeProvider>
    </Provider>
    <iframe
      title='promotion'
      loading='lazy'
      src={URL_PROMOTION}
      style={{ border: '0', width: '100%', height: '64px' }}
    />
  </Suspense>
);

export default Component;
