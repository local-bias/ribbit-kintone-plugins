import { getCybozuGroupUsers, getCybozuOrganizationUsers } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { atomFamily } from 'jotai-family';
import { isProd } from '@/lib/global';

type CybozuGroupUsers = Awaited<ReturnType<typeof getCybozuGroupUsers>>['users'];
type CybozuOrganizationUsers = Awaited<ReturnType<typeof getCybozuOrganizationUsers>>['users'];

/** グループに所属するユーザーを取得するAtom */
export const cybozuGroupUsersAtom = atomFamily((groupCode: string) =>
  atom<Promise<CybozuGroupUsers>>(async () => {
    const { users } = await getCybozuGroupUsers(groupCode);
    !isProd &&
      console.debug(`グループコード: ${groupCode}, ユーザー一覧: ${JSON.stringify(users)}`);
    return users;
  })
);

/** 組織に所属するユーザー一覧を取得するAtom */
export const cybozuOrganizationUsersAtom = atomFamily((organizationCode: string) =>
  atom<Promise<CybozuOrganizationUsers>>(async () => {
    const { users } = await getCybozuOrganizationUsers(organizationCode);
    !isProd &&
      console.debug(`組織コード: ${organizationCode}, ユーザー一覧: ${JSON.stringify(users)}`);
    return users;
  })
);
