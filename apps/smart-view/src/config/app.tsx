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
import { smartViewEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { ThemeProvider } from '@/lib/components/theme-provider';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/sidebar';
import { ConfigErrorAlert } from './components/ui/config-error-alert';

const Component: FC = () => {
  return (
    <>
      <Sidebar />
      <PluginContent>
        <ConfigErrorAlert />
        <PluginErrorBoundary>
          <Form />
        </PluginErrorBoundary>
      </PluginContent>
      <PluginBanner url={smartViewEdition.bannerUrl} />
      <Footer />
    </>
  );
};

const Container: FC = () => (
  <Suspense fallback={<LoaderWithLabel label={t('config.app.root.loading')} />}>
    <Provider store={store}>
      <ThemeProvider>
        <PluginErrorBoundary>
          <PluginConfigProvider config={config}>
            {smartViewEdition.id === 'oss' && <Notification />}
            <Suspense fallback={<LoaderWithLabel label={t('config.app.config.loading')} />}>
              <PluginLayout>
                <Component />
              </PluginLayout>
            </Suspense>
          </PluginConfigProvider>
        </PluginErrorBoundary>
      </ThemeProvider>
    </Provider>
    <iframe title='promotion' loading='lazy' src={URL_PROMOTION} className='border-0 w-full h-16' />
  </Suspense>
);

export default Container;
