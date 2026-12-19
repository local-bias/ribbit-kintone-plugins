import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import Form from './components/model/form';

export default function App() {
  return (
    <DesignSystemConfigApp config={config} t={t} footer={<Footer />}>
      <Form />
    </DesignSystemConfigApp>
  );
}
