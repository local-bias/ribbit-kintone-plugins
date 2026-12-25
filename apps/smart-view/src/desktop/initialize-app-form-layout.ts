import { getFormLayout } from '@konomi-app/kintone-utilities';
import { PLUGIN_NAME } from '@/lib/constants';
import { GUEST_SPACE_ID, isProd } from '@/lib/global';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import {
  getAppModifiedAt,
  isAppSchemaCachePersistenceAvailable,
  loadCachedFormLayout,
  saveCachedFormLayout,
} from './cache-controller';
import { appFormLayoutAtom, currentAppIdAtom, formLayoutReadyAtom } from './states/kintone';

export const initializeAppFormLayout = async (condition: PluginCondition) => {
  try {
    const isReady = store.get(formLayoutReadyAtom);
    if (isReady) {
      return;
    }

    const app = store.get(currentAppIdAtom);
    const cachePersistable =
      (condition.isRecordCacheEnabled ?? false) && isAppSchemaCachePersistenceAvailable();

    if (cachePersistable) {
      const appModifiedAt = await getAppModifiedAt({ appId: app, guestSpaceId: GUEST_SPACE_ID });
      if (appModifiedAt !== null) {
        const cached = await loadCachedFormLayout({
          appId: app,
          guestSpaceId: GUEST_SPACE_ID,
          appModifiedAt,
        });
        if (cached) {
          store.set(appFormLayoutAtom, cached);
          !isProd && console.log(`✨ App Form Layout initialized (cache hit):`, cached);
          return;
        }

        const { layout } = await getFormLayout({ app, guestSpaceId: GUEST_SPACE_ID });
        store.set(appFormLayoutAtom, layout);
        await saveCachedFormLayout({
          appId: app,
          guestSpaceId: GUEST_SPACE_ID,
          appModifiedAt,
          layout,
        });
        !isProd && console.log(`✨ App Form Layout initialized:`, layout);
        return;
      }
    }

    const { layout } = await getFormLayout({ app, guestSpaceId: GUEST_SPACE_ID });
    store.set(appFormLayoutAtom, layout);
    !isProd && console.log(`✨ App Form Layout initialized:`, layout);
  } catch (error) {
    console.error(`[${PLUGIN_NAME}] Error initializing app form layout:`, error);
  } finally {
    store.set(formLayoutReadyAtom, true);
  }
};
