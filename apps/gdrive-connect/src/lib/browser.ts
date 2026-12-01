import { createPluginKetch } from '@repo/utils';
import { isDev, PLUGIN_ID } from './global';

export const ketch = createPluginKetch({
  pluginId: PLUGIN_ID,
  isDev,
});
