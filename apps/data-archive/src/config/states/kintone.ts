import { appViewsAtom, currentAppIdAtom } from '@repo/jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';

/**
 * 現在のアプリの一覧設定一覧（プレビュー環境）
 */
export const currentAppViewsAtom = eagerAtom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appViewsAtom({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});
