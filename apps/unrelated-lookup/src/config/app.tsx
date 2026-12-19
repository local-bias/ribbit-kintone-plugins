import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import type { FC } from 'react';
import { lookupEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import { ConfigErrorAlert } from './components/config-error-alert';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/sidebar';

const AppContainer: FC = () => (
  <DesignSystemConfigApp
    config={config}
    t={t}
    bannerUrl={lookupEdition.bannerUrl}
    checkForUpdates={lookupEdition.id === 'oss'}
    sidebar={<Sidebar />}
    footer={<Footer />}
  >
    <ConfigErrorAlert />
    <Form />
  </DesignSystemConfigApp>
);

export default AppContainer;
