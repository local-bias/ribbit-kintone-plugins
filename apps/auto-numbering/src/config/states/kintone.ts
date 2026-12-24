import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  preview: true,
});

/** 番号を入れられるフィールド（文字列1行。自動計算・ルックアップは除く） */
export const numberFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter(
    (field) =>
      field.type === 'SINGLE_LINE_TEXT' &&
      !('expression' in field && field.expression) &&
      !('lookup' in field && field.lookup)
  );
});

/** 基準日にできるフィールド */
export const dateFieldsAtom = atom(async (get) => {
  const fields = await get(currentAppFieldsAtom);
  return fields.filter((field) => ['DATE', 'DATETIME', 'CREATED_TIME'].includes(field.type));
});
