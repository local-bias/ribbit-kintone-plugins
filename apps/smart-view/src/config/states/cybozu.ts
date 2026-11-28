import {
  getCybozuGroups,
  getCybozuOrganizations,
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

export const cybozuOrganizationsState = atom<Promise<CybozuOrganizations>>(async () => {
  const { organizations } = await getCybozuOrganizations();
  return organizations;
});
