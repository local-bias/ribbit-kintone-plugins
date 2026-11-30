import { PluginSidebar } from '@repo/kintone-react';
import type { FC } from 'react';
import AdditionButton from './condition-addition-button';
import Tabs from './sidebar-tabs';

const Component: FC = () => (
  <PluginSidebar>
    <AdditionButton />
    <Tabs />
  </PluginSidebar>
);

export default Component;
