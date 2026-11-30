import { getFormFields, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { loadable } from '@repo/jotai/utils';
import { GUEST_SPACE_ID } from '@/lib/global';
import { getAppId } from '@/lib/kintone';

export const appFieldsAtom = atom<Promise<kintoneAPI.FieldProperty[]>>(async () => {
  const app = getAppId();
  if (!app) {
    throw new Error('アプリのフィールド情報が取得できませんでした');
  }

  const { properties } = await getFormFields({
    app,
    preview: true,
    guestSpaceId: GUEST_SPACE_ID,
  });

  // サブテーブルはコンテナ自体ではなく、内包するフィールドを選択肢として展開する
  const values = Object.values(properties).flatMap((field) => {
    if (field.type === 'SUBTABLE') {
      return Object.values(field.fields);
    }
    return field;
  });

  return values.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
});

export const appFieldsLoadableAtom = loadable(appFieldsAtom);

/**
 * フィールドコードから表示ラベルを引くマップ（読み込み完了前は空マップ）
 */
export const appFieldLabelMapAtom = atom<ReadonlyMap<string, string>>((get) => {
  const state = get(appFieldsLoadableAtom);
  if (state.state !== 'hasData') {
    return new Map();
  }
  const map = new Map<string, string>();
  for (const field of state.data) {
    map.set(field.code, field.label);
  }
  return map;
});

/**
 * アプリに存在するフィールドコードの集合（読み込み完了前は `null`）
 */
export const availableFieldCodesAtom = atom<ReadonlySet<string> | null>((get) => {
  const state = get(appFieldsLoadableAtom);
  if (state.state !== 'hasData') {
    return null;
  }
  return new Set(state.data.map((field) => field.code));
});
