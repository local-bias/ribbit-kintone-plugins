import { PLUGIN_NAME } from '@/lib/constants';
import { GUEST_SPACE_ID, isProd } from '@/lib/global';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import { ensureFieldProperties } from './ensure-field-properties';
import { currentAppIdAtom, propertiesReadyAtom } from './states/kintone';

export const initializeAppProperties = async (condition: PluginCondition) => {
  try {
    const isReady = store.get(propertiesReadyAtom);
    if (isReady) {
      return;
    }

    const appId = store.get(currentAppIdAtom);
    const properties = await ensureFieldProperties({
      appId,
      guestSpaceId: GUEST_SPACE_ID,
      isCacheEnabled: condition.isRecordCacheEnabled ?? false,
    });
    !isProd && console.log(`✨ App properties initialized:`, properties);
  } catch (error) {
    console.error(`[${PLUGIN_NAME}] Failed to initialize app properties:`, error);
  } finally {
    store.set(propertiesReadyAtom, true);
  }
};
