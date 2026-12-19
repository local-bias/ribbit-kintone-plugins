import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import { kanbanEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/model/sidebar';

export default function App() {
  return (
    <DesignSystemConfigApp
      config={config}
      t={t}
      sidebar={<Sidebar />}
      footer={<Footer />}
      bannerUrl={kanbanEdition.bannerUrl}
      checkForUpdates={kanbanEdition.id === 'oss'}
    >
      <Form />
    </DesignSystemConfigApp>
  );
}
