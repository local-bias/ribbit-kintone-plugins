import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  appFormFieldsAtom,
  appFormLayoutState,
  createAllKintoneAppsAtom,
  createCurrentAppFieldsAtom,
  currentAppIdAtom,
} from '@repo/jotai';
import { atom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { GUEST_SPACE_ID } from '@/lib/global';

const referenceAppIdAtom = getConditionPropertyAtom('referenceAppId');

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

export const currentAppLayoutAtom = atom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormLayoutState({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

export const allAppsAtom = createAllKintoneAppsAtom({
  guestSpaceId: GUEST_SPACE_ID,
});

export const referenceAppFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async (get) => {
  const referenceAppId = get(referenceAppIdAtom);
  if (!referenceAppId) {
    return [];
  }
  try {
    return await get(
      appFormFieldsAtom({
        app: referenceAppId,
        guestSpaceId: GUEST_SPACE_ID,
      })
    );
  } catch {
    return [];
  }
});
