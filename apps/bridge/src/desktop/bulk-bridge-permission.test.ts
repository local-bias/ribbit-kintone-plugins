import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { PluginCommonConfig } from '@/schema/plugin-config';

const mocks = vi.hoisted(() => ({
  getCybozuUserGroups: vi.fn(),
  getCybozuUserOrganizations: vi.fn(),
}));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  ...mocks,
}));

const { canExecuteBulkBridge } = await import('./bulk-bridge-permission');

const createCommonConfig = (overrides: Partial<PluginCommonConfig> = {}): PluginCommonConfig => ({
  showResult: false,
  isBulkBridgeEnabled: true,
  isBulkBridgeUserControlEnabled: false,
  bulkBridgeUsers: [],
  ...overrides,
});

beforeEach(() => {
  mocks.getCybozuUserGroups.mockReset().mockResolvedValue({ groups: [] });
  mocks.getCybozuUserOrganizations.mockReset().mockResolvedValue({ organizations: [] });
});

describe('canExecuteBulkBridge', () => {
  test('機能が無効の場合は実行できない', async () => {
    await expect(
      canExecuteBulkBridge(createCommonConfig({ isBulkBridgeEnabled: false }))
    ).resolves.toBe(false);
  });

  test('ユーザー制限が無効の場合はすべてのユーザーが実行できる', async () => {
    await expect(canExecuteBulkBridge(createCommonConfig())).resolves.toBe(true);
    expect(mocks.getCybozuUserGroups).not.toHaveBeenCalled();
    expect(mocks.getCybozuUserOrganizations).not.toHaveBeenCalled();
  });

  test('ユーザー制限が有効で許可リストが空の場合は実行できない', async () => {
    await expect(
      canExecuteBulkBridge(
        createCommonConfig({ isBulkBridgeUserControlEnabled: true, bulkBridgeUsers: [] })
      )
    ).resolves.toBe(false);
  });

  test('ログインユーザーが許可リストに含まれる場合は実行できる', async () => {
    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [{ type: 'user', code: 'test-user' }],
        })
      )
    ).resolves.toBe(true);
  });

  test('別のユーザーだけが許可されている場合は実行できない', async () => {
    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [{ type: 'user', code: 'another-user' }],
        })
      )
    ).resolves.toBe(false);
  });

  test('所属グループが許可されている場合は実行できる', async () => {
    mocks.getCybozuUserGroups.mockResolvedValue({ groups: [{ code: 'admin', name: '管理者' }] });

    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [{ type: 'group', code: 'admin' }],
        })
      )
    ).resolves.toBe(true);
  });

  test('所属組織が許可されている場合は実行できる', async () => {
    mocks.getCybozuUserOrganizations.mockResolvedValue({
      organizations: [{ code: 'sales', name: '営業部' }],
    });

    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [{ type: 'organization', code: 'sales' }],
        })
      )
    ).resolves.toBe(true);
  });

  test('組織APIが organizationTitles 形式で返す場合も判定できる', async () => {
    // `/v1/user/organizations.json` の実際のレスポンス形式
    mocks.getCybozuUserOrganizations.mockResolvedValue({
      organizationTitles: [
        { organization: { code: 'sales', name: '営業部' }, title: null },
        { organization: { code: 'dev', name: '開発部' }, title: null },
      ],
    });

    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [{ type: 'organization', code: 'dev' }],
        })
      )
    ).resolves.toBe(true);

    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [{ type: 'organization', code: 'other' }],
        })
      )
    ).resolves.toBe(false);
  });

  test('想定外のレスポンス形式でも例外にならない', async () => {
    mocks.getCybozuUserOrganizations.mockResolvedValue({});
    mocks.getCybozuUserGroups.mockResolvedValue({});

    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [
            { type: 'organization', code: 'sales' },
            { type: 'group', code: 'admin' },
          ],
        })
      )
    ).resolves.toBe(false);
  });

  test('複数の許可条件のいずれかを満たせば実行できる', async () => {
    mocks.getCybozuUserGroups.mockResolvedValue({ groups: [{ code: 'admin', name: '管理者' }] });

    await expect(
      canExecuteBulkBridge(
        createCommonConfig({
          isBulkBridgeUserControlEnabled: true,
          bulkBridgeUsers: [
            { type: 'user', code: 'another-user' },
            { type: 'group', code: 'admin' },
          ],
        })
      )
    ).resolves.toBe(true);
  });

  test('許可リストに無い種別は問い合わせない', async () => {
    await canExecuteBulkBridge(
      createCommonConfig({
        isBulkBridgeUserControlEnabled: true,
        bulkBridgeUsers: [{ type: 'group', code: 'admin' }],
      })
    );

    expect(mocks.getCybozuUserGroups).toHaveBeenCalledTimes(1);
    expect(mocks.getCybozuUserOrganizations).not.toHaveBeenCalled();
  });

  test('許可ユーザーが未設定でも例外にならない', async () => {
    const config = {
      ...createCommonConfig({ isBulkBridgeUserControlEnabled: true }),
      bulkBridgeUsers: undefined,
    } as unknown as PluginCommonConfig;

    await expect(canExecuteBulkBridge(config)).resolves.toBe(false);
  });
});
