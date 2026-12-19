import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import { ganttEdition } from '#edition';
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
      bannerUrl={ganttEdition.bannerUrl}
      checkForUpdates={ganttEdition.id === 'oss'}
    >
      <Form />
    </DesignSystemConfigApp>
  );
}
