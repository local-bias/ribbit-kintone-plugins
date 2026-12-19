import { getAppId, getViews } from '@konomi-app/kintone-utilities';
import { rbToast } from '@repo/design-system';
import { handleLoadingEndAtom, handleLoadingStartAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';
import { allAppViewsAtom } from '../states/kintone';

export const initializeAppViewsAtom = atom(null, async (_, set) => {
  try {
    set(handleLoadingStartAtom);
    const app = getAppId();
    if (!app) {
      throw new Error(t('config.error.fieldInfoNotFound'));
    }

    const { views } = await getViews({
      app,
      preview: true,
      guestSpaceId: GUEST_SPACE_ID,
      debug: isDev,
    });

    set(allAppViewsAtom, views);
  } catch {
    rbToast.error(t('config.error.viewInfoNotFound'));
  } finally {
    set(handleLoadingEndAtom);
  }
});
