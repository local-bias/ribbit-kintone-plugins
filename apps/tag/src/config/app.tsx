import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import type { FC } from 'react';
import { t } from '@/lib/i18n';
import config from '../../plugin.config.mjs';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/model/sidebar';

const App: FC = () => (
  <DesignSystemConfigApp config={config} t={t} sidebar={<Sidebar />} footer={<Footer />}>
    <Form />
  </DesignSystemConfigApp>
);

export default App;
