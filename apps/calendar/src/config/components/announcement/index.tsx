import { PluginLocalStorage } from '@konomi-app/kintone-utilities';
import type { FC } from 'react';
import { LOCAL_STORAGE_KEY, PLUGIN_VERSION } from '@/lib/static';
import { NewVersionAlert } from '../ui/new-version-alert';

const localStorage = new PluginLocalStorage(LOCAL_STORAGE_KEY);
localStorage.updateVersion(PLUGIN_VERSION);

const Component: FC = () => {
  if (!localStorage.hasNewVersion) {
    return null;
  }
  return (
    <div>
      <NewVersionAlert />
    </div>
  );
};

export default Component;
