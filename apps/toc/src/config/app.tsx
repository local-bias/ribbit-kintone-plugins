import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import type { FC } from 'react';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import Form from './components/model/form';

const App: FC = () => (
  <DesignSystemConfigApp config={config} t={t} footer={<Footer />}>
    <Form />
  </DesignSystemConfigApp>
);

export default App;
