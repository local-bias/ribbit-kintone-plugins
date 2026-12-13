import { URL_BANNER, URL_PROMOTION } from '@repo/constants';
import { ConfigBanner, ConfigShell, Loader, Stack } from '@repo/design-system';
import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { Suspense } from 'react';
import { t } from '@/lib/i18n';
import AiSection from './components/ai-section';
import AllowLists from './components/allow-lists';
import AssetAppSection from './components/asset-app-section';
import ChoiceValuesSection from './components/choice-values-section';
import { PluginErrorBoundary } from './components/error-boundary';
import FieldMappingSection from './components/field-mapping-section';
import Footer from './components/footer';

/**
 * 設定画面
 *
 * 本プラグインに「条件」の概念は無いため、サイドバーを出さず共通設定だけを表示する(ADR-8)
 */
export default function App() {
  return (
    <Suspense fallback={<Loader label={t('common.config.rootIsLoading')} />}>
      <Provider store={store}>
        <PluginErrorBoundary>
          <Suspense fallback={<Loader label={t('common.config.formIsLoading')} />}>
            <ConfigShell
              banner={<ConfigBanner url={URL_BANNER} />}
              footer={<Footer />}
              promotionUrl={URL_PROMOTION}
            >
              <PluginErrorBoundary>
                <Stack gap='lg'>
                  <AssetAppSection />
                  <FieldMappingSection />
                  <ChoiceValuesSection />
                  <AiSection />
                  <AllowLists />
                </Stack>
              </PluginErrorBoundary>
            </ConfigShell>
          </Suspense>
        </PluginErrorBoundary>
      </Provider>
    </Suspense>
  );
}
