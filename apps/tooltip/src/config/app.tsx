import { URL_BANNER, URL_PROMOTION } from '@repo/constants';
import { ConfigBanner, ConfigShell, Loader } from '@repo/design-system';
import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { Suspense } from 'react';
import { PluginErrorBoundary } from '@/components/error-boundary';
import { t } from '@/lib/i18n';
import Footer from './components/footer';
import Form from './components/form';
import Sidebar from './components/sidebar';

export default function ConfigApp() {
  return (
    <Suspense fallback={<Loader label={t('common.config.rootIsLoading')} />}>
      <Provider store={store}>
        <PluginErrorBoundary>
          <Suspense fallback={<Loader label={t('common.config.formIsLoading')} />}>
            <ConfigShell
              sidebar={
                <PluginErrorBoundary>
                  <Sidebar />
                </PluginErrorBoundary>
              }
              banner={<ConfigBanner url={URL_BANNER} />}
              footer={<Footer />}
              promotionUrl={URL_PROMOTION}
            >
              <PluginErrorBoundary>
                <Form />
              </PluginErrorBoundary>
            </ConfigShell>
          </Suspense>
        </PluginErrorBoundary>
      </Provider>
    </Suspense>
  );
}
