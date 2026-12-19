import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n-plugin';
import Footer from './components/footer';
import Form from './components/form';
import Sidebar from './components/sidebar';

export default function ConfigApp() {
  return (
    <DesignSystemConfigApp config={config} t={t} sidebar={<Sidebar />} footer={<Footer />}>
      <Form />
    </DesignSystemConfigApp>
  );
}
