import { getCybozuUserGroups, getCybozuUserOrganizations } from '@konomi-app/kintone-utilities';
import type { PluginCommonConfig } from '@/schema/plugin-config';

/**
 * ユーザーの所属組織APIのレスポンス
 *
 * `/v1/user/organizations.json` は `organizationTitles` で返るが、
 * ライブラリの型定義は `organizations` を想定しているため、両方の形式を受け付ける。
 */
type UserOrganizationsResponse = {
  organizations?: { code: string }[];
  organizationTitles?: { organization?: { code: string } }[];
};

/** ログインユーザーが所属するグループのコード一覧を取得します */
const fetchUserGroupCodes = async (userCode: string): Promise<string[]> => {
  const { groups } = await getCybozuUserGroups(userCode);
  return Array.isArray(groups) ? groups.map((group) => group.code) : [];
};

/** ログインユーザーが所属する組織のコード一覧を取得します */
const fetchUserOrganizationCodes = async (userCode: string): Promise<string[]> => {
  const response = (await getCybozuUserOrganizations(userCode)) as UserOrganizationsResponse;

  if (Array.isArray(response.organizations)) {
    return response.organizations.map((organization) => organization.code);
  }
  if (Array.isArray(response.organizationTitles)) {
    return response.organizationTitles
      .map(({ organization }) => organization?.code)
      .filter((code): code is string => !!code);
  }
  return [];
};

/**
 * ログインユーザーが一括連携を実行できるかどうかを判定します
 *
 * - 機能自体が無効の場合は`false`
 * - ユーザー制限が無効の場合はすべてのユーザーが実行可能
 * - ユーザー制限が有効の場合、許可リストにログインユーザー・所属グループ・所属組織が
 *   含まれる場合のみ実行可能
 *
 * @param common - プラグインの共通設定
 * @returns 一括連携を実行できる場合は`true`
 */
export const canExecuteBulkBridge = async (common: PluginCommonConfig): Promise<boolean> => {
  if (!common.isBulkBridgeEnabled) {
    return false;
  }
  if (!common.isBulkBridgeUserControlEnabled) {
    return true;
  }

  const allowedUsers = common.bulkBridgeUsers ?? [];
  if (allowedUsers.length === 0) {
    return false;
  }

  const userCode = kintone.getLoginUser().code ?? '';

  // 許可リストに含まれる種別のみ問い合わせる
  const needsGroups = allowedUsers.some((user) => user.type === 'group');
  const needsOrganizations = allowedUsers.some((user) => user.type === 'organization');

  const [groupCodes, organizationCodes] = await Promise.all([
    needsGroups ? fetchUserGroupCodes(userCode) : Promise.resolve<string[]>([]),
    needsOrganizations ? fetchUserOrganizationCodes(userCode) : Promise.resolve<string[]>([]),
  ]);

  return allowedUsers.some((allowed) => {
    if (allowed.type === 'user') {
      return allowed.code === userCode;
    }
    if (allowed.type === 'group') {
      return groupCodes.includes(allowed.code);
    }
    return organizationCodes.includes(allowed.code);
  });
};
