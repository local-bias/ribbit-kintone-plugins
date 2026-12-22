import { getAppStatus } from '@konomi-app/kintone-utilities';
import { currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

/**
 * 設定中のアプリのプロセス管理（運用環境に未反映の変更も含む）
 */
export const previewAppStatusAtom = atom(async (get) => {
  const app = get(currentAppIdAtom);
  const status = await getAppStatus({
    app,
    preview: true,
    lang: 'user',
    guestSpaceId: GUEST_SPACE_ID,
  });
  return {
    enabled: status.enable,
    stateNames: Object.values(status.states ?? {})
      .sort((a, b) => Number(a.index) - Number(b.index))
      .map((state) => state.name),
  };
});
