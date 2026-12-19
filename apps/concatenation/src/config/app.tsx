import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/footer';
import ConditionForm from './components/model/form';
import Sidebar from './components/sidebar';

export default function App() {
  return (
    <DesignSystemConfigApp config={config} t={t} sidebar={<Sidebar />} footer={<Footer />}>
      <ConditionForm />
    </DesignSystemConfigApp>
  );
}
