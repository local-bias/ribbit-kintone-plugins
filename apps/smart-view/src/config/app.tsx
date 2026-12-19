import { Stack } from '@repo/design-system';
import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import type { FC } from 'react';
import { smartViewEdition } from '#edition';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import Form from './components/model/form';
import Sidebar from './components/sidebar';
import { ConfigErrorAlert } from './components/ui/config-error-alert';

const App: FC = () => (
  <DesignSystemConfigApp
    config={config}
    t={t}
    sidebar={<Sidebar />}
    footer={<Footer />}
    bannerUrl={smartViewEdition.bannerUrl}
    checkForUpdates={smartViewEdition.id === 'oss'}
  >
    <Stack gap='lg'>
      <ConfigErrorAlert />
      <Form />
    </Stack>
  </DesignSystemConfigApp>
);

export default App;
