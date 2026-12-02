import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { eagerAtom } from 'jotai-eager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { RESTORABLE_FIELD_TYPES } from '@/lib/record-serializer';

/**
 * 現在のアプリのフォームフィールド一覧（プレビュー環境）
 */
export const currentAppFieldsAtom = eagerAtom((get) => {
  const app = get(currentAppIdAtom);
  return get(
    appFormFieldsAtom({
      app,
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

/**
 * 下書き保存・復元対象として選択可能なフィールド一覧。
 * システムフィールド・計算・添付ファイル・関連レコードは除外して表示する。
 */
export const restorableAppFieldsAtom = eagerAtom((get): kintoneAPI.FieldProperty[] => {
  const fields = get(currentAppFieldsAtom);
  return fields.filter((field) => RESTORABLE_FIELD_TYPES.has(field.type));
});
