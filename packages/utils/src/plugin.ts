import { createKetch } from '@konomi-app/ketch';
import { URL_PLUGIN_CDN } from '@repo/constants';

export async function hasNewVersion(pluginId: string, currentVersion: string) {
  try {
    const url = `${URL_PLUGIN_CDN}/${pluginId}/version`;
    const ketch = createKetch({ pluginId });
    const response = await ketch(url);
    if (!response.ok) {
      return false;
    }
    const version = (await response.text()).trim();
    return version.length > 0 && version !== currentVersion;
  } catch {
    return false;
  }
}
