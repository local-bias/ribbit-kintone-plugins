import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import { bridgeEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/sidebar';

export default function PluginConfigApp() {
  return (
    <DesignSystemConfigApp
      config={config}
      t={t}
      bannerUrl={bridgeEdition.bannerUrl}
      checkForUpdates={bridgeEdition.id === 'oss'}
      sidebar={<Sidebar />}
      footer={<Footer />}
    >
      <Form />
    </DesignSystemConfigApp>
  );
}
