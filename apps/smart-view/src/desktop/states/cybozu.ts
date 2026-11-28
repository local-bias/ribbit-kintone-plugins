import {
  getCybozuGroups,
  getCybozuOrganizations,
  getCybozuUserGroups,
  getCybozuUserOrganizations,
  getCybozuUsers,
} from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';

type CybozuUsers = Awaited<ReturnType<typeof getCybozuUsers>>['users'];
type CybozuGroups = Awaited<ReturnType<typeof getCybozuGroups>>['groups'];
type CybozuOrganizations = Awaited<ReturnType<typeof getCybozuOrganizations>>['organizations'];

export const cybozuUsersAtom = atom<Promise<CybozuUsers>>(async () => {
  const { users } = await getCybozuUsers();
  return users;
});

export const cybozuGroupsAtom = atom<Promise<CybozuGroups>>(async () => {
  const { groups } = await getCybozuGroups();
  return groups;
});

export const cybozuOrganizationsAtom = atom<Promise<CybozuOrganizations>>(async () => {
  const { organizations } = await getCybozuOrganizations();
  return organizations;
});

export const cybozuUserCodeAtom = atom<string>(kintone.getLoginUser().code ?? '');

export const cybozuUserGroupsAtom = atom<Promise<CybozuGroups>>(async (get) => {
  const code = get(cybozuUserCodeAtom);
  const { groups } = await getCybozuUserGroups(code);
  return groups;
});

export const cybozuUserOrganizationsAtom = atom<Promise<CybozuOrganizations>>(async (get) => {
  const code = get(cybozuUserCodeAtom);
  const { organizations } = await getCybozuUserOrganizations(code);
  return organizations;
});
