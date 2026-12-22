import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});
