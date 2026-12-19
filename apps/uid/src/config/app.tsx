import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import type { FC } from 'react';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Debug from './components/model/debug';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/model/sidebar';

const App: FC = () => (
  <DesignSystemConfigApp config={config} t={t} sidebar={<Sidebar />} footer={<Footer />}>
    <Form />
    <Debug />
  </DesignSystemConfigApp>
);

export default App;
