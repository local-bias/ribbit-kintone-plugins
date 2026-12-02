import { getAppStatus, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormLayoutState, currentAppIdAtom } from '@repo/jotai';
import { createCurrentAppFieldsAtom } from '@repo/plugin/react';
import { atom } from 'jotai';
import { buildBulkEditRows } from '@/lib/bulk-edit';
import {
  type CybozuEntity,
  fetchAllCybozuGroups,
  fetchAllCybozuOrganizations,
  fetchAllCybozuUsers,
} from '@/lib/cybozu';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import {
  filterTargetFields,
  getLabelKey,
  getLayoutGroups,
  getLayoutHrElementIds,
  getLayoutLabelKeys,
  getLayoutLabels,
  getLayoutSpacers,
} from '@/lib/kintone';

const allCurrentAppFieldsAtom = createCurrentAppFieldsAtom({ guestSpaceId: GUEST_SPACE_ID });

/** 表示・非表示の対象として選択できる、このアプリのフィールド一覧 */
export const currentAppFieldsAtom = atom(async (get) =>
  filterTargetFields(await get(allCurrentAppFieldsAtom))
);

const currentAppFormLayoutAtom = atom(async (get) => {
  const app = get(currentAppIdAtom);
  return await get(appFormLayoutState({ app, guestSpaceId: GUEST_SPACE_ID, preview: true }));
});

/** このアプリのグループフィールドの選択肢一覧(コードと表示名) */
export const currentAppGroupOptionsAtom = atom<Promise<EntityOption[]>>(async (get) => {
  const [layout, fields] = await Promise.all([
    get(currentAppFormLayoutAtom),
    get(allCurrentAppFieldsAtom),
  ]);
  const labelByCode = new Map(
    fields.map((field: kintoneAPI.FieldProperty) => [field.code, field.label])
  );
  return getLayoutGroups(layout).map((group) => ({
    code: group.code,
    name: labelByCode.get(group.code) || group.code,
  }));
});

/** このアプリのスペースフィールドの要素ID一覧 */
export const currentAppSpacerElementIdsAtom = atom(async (get) =>
  getLayoutSpacers(await get(currentAppFormLayoutAtom)).map((spacer) => spacer.elementId)
);

/**
 * このアプリのラベルフィールドの選択肢一覧
 *
 * 要素IDを持つラベルは要素IDを、持たないラベルは文言をキーとして扱います
 */
export const currentAppLabelKeysAtom = atom(async (get) =>
  getLayoutLabelKeys(await get(currentAppFormLayoutAtom))
);

/**
 * ラベルのキー(要素IDまたは文言)から設定画面での表示名への対応表
 *
 * 要素IDが設定されているラベルは、要素IDだけでは判別しにくいため文言を併記します
 */
export const currentAppLabelDisplayMapAtom = atom<Promise<Record<string, string>>>(async (get) => {
  const labels = getLayoutLabels(await get(currentAppFormLayoutAtom));
  const map: Record<string, string> = {};
  for (const label of labels) {
    const key = getLabelKey(label);
    if (!key) {
      continue;
    }
    map[key] =
      label.elementId && label.text && label.text !== label.elementId
        ? `${label.text} (${label.elementId})`
        : key;
  }
  return map;
});

/** このアプリの罫線のうち、要素IDが設定されているものの要素ID一覧 */
export const currentAppHrElementIdsAtom = atom(async (get) =>
  getLayoutHrElementIds(await get(currentAppFormLayoutAtom))
);

/**
 * 一括編集に表示する、レイアウト順の要素一覧
 *
 * グループフィールドの表示名も解決する必要があるため、
 * 絞り込む前のフィールド情報を渡します
 */
export const bulkEditRowsAtom = atom(async (get) =>
  buildBulkEditRows({
    layout: await get(currentAppFormLayoutAtom),
    fieldProperties: await get(allCurrentAppFieldsAtom),
  })
);

/**
 * このアプリのプロセス管理のステータス名一覧
 *
 * プロセス管理が無効な場合は空配列を返します
 */
export const currentAppStatusNamesAtom = atom(async (get) => {
  const app = get(currentAppIdAtom);
  const status = await getAppStatus({
    app,
    preview: true,
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
  });
  return status.enable ? Object.keys(status.states ?? {}) : [];
});

/**
 * ユーザー・グループ・組織・グループフィールドのように、コードと表示名を持つ選択肢
 */
export type EntityOption = CybozuEntity;

/** kintone環境の全ユーザー(100件超の環境にも対応) */
export const cybozuUsersAtom = atom<Promise<EntityOption[]>>(fetchAllCybozuUsers);

/** kintone環境の全グループ(100件超の環境にも対応) */
export const cybozuGroupsAtom = atom<Promise<EntityOption[]>>(fetchAllCybozuGroups);

/** kintone環境の全組織(100件超の環境にも対応) */
export const cybozuOrganizationsAtom = atom<Promise<EntityOption[]>>(fetchAllCybozuOrganizations);
