import { DesignSystemConfigApp } from '@repo/plugin/design-system';
import type { FC } from 'react';
import config from '@/../plugin.config.mjs';
import { t } from '@/lib/i18n';
import Footer from './components/model/footer';
import ConditionForm from './components/model/form';
import Sidebar from './components/model/sidebar';

const ConfigApp: FC = () => (
  <DesignSystemConfigApp config={config} t={t} sidebar={<Sidebar />} footer={<Footer />}>
    <ConditionForm />
  </DesignSystemConfigApp>
);

export default ConfigApp;
