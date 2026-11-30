import { JotaiText } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { getCommonPropertyAtom } from '@/config/states/plugin';

const Component: FC = () => (
  <div className='p-4'>
    <PluginFormSection>
      <PluginFormTitle></PluginFormTitle>
      <PluginFormDescription last></PluginFormDescription>
      <JotaiText atom={getCommonPropertyAtom('memo')} label={'$'} placeholder={'#'} />
    </PluginFormSection>
  </div>
);

export default Component;
