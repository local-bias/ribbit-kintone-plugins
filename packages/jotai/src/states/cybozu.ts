import {
  getCybozuGroups,
  getCybozuOrganizations,
  getCybozuUsers,
} from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';

export type CybozuUsers = Awaited<ReturnType<typeof getCybozuUsers>>['users'];
export type CybozuGroups = Awaited<ReturnType<typeof getCybozuGroups>>['groups'];
export type CybozuOrganizations = Awaited<
  ReturnType<typeof getCybozuOrganizations>
>['organizations'];

/**
 * cybozu.com ユーザー一覧を取得する共通 atom（`@konomi-app/kintone-utilities` 経由・最大 100 件）。
 * 101 件以上の環境で全件ページングが必要なアプリは独自のページング取得を使用してください。
 */
export const cybozuUsersAtom = atom<Promise<CybozuUsers>>(async () => {
  const { users } = await getCybozuUsers();
  return users;
});

/**
 * cybozu.com グループ一覧を取得する共通 atom（`@konomi-app/kintone-utilities` 経由・最大 100 件）。
 */
export const cybozuGroupsAtom = atom<Promise<CybozuGroups>>(async () => {
  const { groups } = await getCybozuGroups();
  return groups;
});

/**
 * cybozu.com 組織一覧を取得する共通 atom（`@konomi-app/kintone-utilities` 経由・最大 100 件）。
 */
export const cybozuOrganizationsAtom = atom<Promise<CybozuOrganizations>>(async () => {
  const { organizations } = await getCybozuOrganizations();
  return organizations;
});
