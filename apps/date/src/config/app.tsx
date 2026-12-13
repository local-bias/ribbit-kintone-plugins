import { ConfigBanner, ConfigShell, Loader } from '@repo/design-system';
import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { type FC, Suspense } from 'react';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { URL_BANNER, URL_PROMOTION } from '@/lib/constants';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import ConditionForm from './components/model/form';
import Sidebar from './components/model/sidebar';

const ConfigApp: FC = () => (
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
              <ConditionForm />
            </PluginErrorBoundary>
          </ConfigShell>
        </Suspense>
      </PluginErrorBoundary>
    </Provider>
  </Suspense>
);

export default ConfigApp;
