import { describe, expect, it, vi } from 'vitest';
import type { PluginCondition, PluginConfig, ProxyHttpMethod } from '@/schema/plugin-config';
import {
  buildInitialSecretDrafts,
  buildProxySyncPlan,
  type ConditionSecretDraft,
  executeProxySyncTransaction,
  extractPersistedTargets,
  type PersistedProxyTarget,
  type ProxyConfigPayload,
  type ProxyConfigReadResult,
  ProxySaveTimeoutError,
  ProxyTransactionError,
  readProxyConfigDetailed,
  runWithSaveTimeout,
  saveProxyConfig,
} from './proxy-config';

describe('buildProxySyncPlan', () => {
  it('同一オリジン内の URL・メソッド変更時は保存済み秘匿値を引き継ぎ、旧ペアを deletions に積む', () => {
    const stored = new Map<string, ProxyConfigPayload>([
      [
        'GET\0https://api.example.com/v1',
        {
          headers: { Authorization: 'Bearer secret-token' },
          data: { api_key: 'secret-param' },
        },
      ],
    ]);
    const reader = (url: string, method: ProxyHttpMethod) =>
      stored.get(`${method}\0${url}`) ?? null;

    const previousTargets: PersistedProxyTarget[] = [
      {
        conditionId: 'c1',
        urlPrefix: 'https://api.example.com/v1',
        methods: ['GET'],
      },
    ];

    const conditions: PluginCondition[] = [
      {
        id: 'c1',
        profileKey: 'example',
        memo: '',
        enabled: true,
        urlPrefix: 'https://api.example.com/v2',
        methods: ['GET', 'POST'],
        secretHeaderNames: ['Authorization'],
        secretDataKeys: ['api_key'],
      },
    ];

    const drafts: Record<string, ConditionSecretDraft> = {
      c1: {
        headers: [
          { id: 'h1', key: 'Authorization', value: '', persistedKey: 'Authorization' },
          { id: 'h2', key: 'X-Extra', value: 'new-val', persistedKey: null },
        ],
        data: [{ id: 'd1', key: 'api_key', value: '', persistedKey: 'api_key' }],
      },
    };

    const plan = buildProxySyncPlan({
      conditions,
      secretDrafts: drafts,
      previousTargets,
      reader,
    });

    expect(plan.upserts).toEqual([
      {
        url: 'https://api.example.com/v2',
        method: 'GET',
        headers: { Authorization: 'Bearer secret-token', 'X-Extra': 'new-val' },
        data: { api_key: 'secret-param' },
      },
      {
        url: 'https://api.example.com/v2',
        method: 'POST',
        headers: { Authorization: 'Bearer secret-token', 'X-Extra': 'new-val' },
        data: { api_key: 'secret-param' },
      },
    ]);
    expect(plan.deletions).toEqual([{ url: 'https://api.example.com/v1', method: 'GET' }]);
    expect(plan.normalizedConditions[0]?.secretHeaderNames).toEqual(['Authorization', 'X-Extra']);
    expect(plan.normalizedConditions[0]?.secretDataKeys).toEqual(['api_key']);
  });

  it('オリジン（ホスト）を変更した場合は別ホストへの誤移行を防ぐため既存秘匿値を自動引き継ぎしない', () => {
    const reader = () => ({
      headers: { Authorization: 'Bearer origin-a-secret' },
      data: {},
    });

    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: 'c1',
            profileKey: 'example',
            memo: '',
            enabled: true,
            urlPrefix: 'https://other-host.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: ['Authorization'],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {
          c1: {
            headers: [{ id: 'h1', key: 'Authorization', value: '', persistedKey: 'Authorization' }],
            data: [],
          },
        },
        previousTargets: [
          {
            conditionId: 'c1',
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
          },
        ],
        reader,
      })
    ).toThrow(/値を入力/);
  });

  it('無効化（enabled: false）プロファイルは upserts に含めず、旧ターゲットを deletions で消去する', () => {
    const plan = buildProxySyncPlan({
      conditions: [
        {
          id: 'c1',
          profileKey: 'admin-api',
          memo: '',
          enabled: false,
          urlPrefix: 'https://api.example.com/admin',
          methods: ['GET'],
          secretHeaderNames: ['Authorization'],
          secretDataKeys: [],
        },
      ],
      secretDrafts: {
        c1: {
          headers: [{ id: 'h1', key: 'Authorization', value: '', persistedKey: 'Authorization' }],
          data: [],
        },
      },
      previousTargets: [
        {
          conditionId: 'c1',
          urlPrefix: 'https://api.example.com/admin',
          methods: ['GET'],
        },
      ],
      reader: () => ({ headers: { Authorization: 'Bearer admin-secret' }, data: {} }),
    });

    expect(plan.upserts).toEqual([]);
    expect(plan.deletions).toEqual([{ url: 'https://api.example.com/admin', method: 'GET' }]);
    expect(plan.nextPersistedTargets).toEqual([]);
  });

  it('secretDrafts が未定義の条件は旧シークレットを裏で復活させない', () => {
    const plan = buildProxySyncPlan({
      conditions: [
        {
          id: 'new-cond',
          profileKey: 'fresh',
          memo: '',
          enabled: true,
          urlPrefix: 'https://api.example.com/v1',
          methods: ['GET'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
      ],
      secretDrafts: {},
      previousTargets: [
        {
          conditionId: 'old-cond',
          urlPrefix: 'https://api.example.com/v1',
          methods: ['GET'],
        },
      ],
      reader: () => ({ headers: { Authorization: 'Bearer leaked-old-secret' }, data: {} }),
    });

    expect(plan.upserts).toEqual([
      {
        url: 'https://api.example.com/v1',
        method: 'GET',
        headers: {},
        data: {},
      },
    ]);
  });

  it('リセット後の未入力 1 条件はプロファイル 0 件として保存を許可し旧ターゲットを全削除する', () => {
    const plan = buildProxySyncPlan({
      conditions: [
        {
          id: 'empty-1',
          profileKey: '',
          memo: '',
          enabled: true,
          urlPrefix: '',
          methods: ['GET'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
      ],
      secretDrafts: {},
      previousTargets: [
        {
          conditionId: 'old-1',
          urlPrefix: 'https://api.example.com/v1',
          methods: ['GET', 'POST'],
        },
      ],
      reader: () => null,
    });

    expect(plan.upserts).toEqual([]);
    expect(plan.deletions).toEqual([
      { url: 'https://api.example.com/v1', method: 'GET' },
      { url: 'https://api.example.com/v1', method: 'POST' },
    ]);
    expect(plan.nextPersistedTargets).toEqual([]);
    expect(plan.isFullDeletion).toBe(true);
  });

  it('conditions が空配列、または空ID・重複IDを含む場合は保存直前にエラーを投げる', () => {
    expect(() =>
      buildProxySyncPlan({
        conditions: [],
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/1件も存在しません/);

    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: '   ',
            profileKey: 'api-a',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/設定IDが空/);

    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: 'dup-id',
            profileKey: 'api-a',
            memo: '',
            enabled: true,
            urlPrefix: 'https://a.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
          {
            id: 'dup-id',
            profileKey: 'api-b',
            memo: '',
            enabled: true,
            urlPrefix: 'https://b.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/重複/);
  });

  it('異なるプロファイル間で同一メソッドかつ URL 文字列前方一致が競合する設定を禁止し、別メソッドは許可する', () => {
    // 末尾スラッシュ違い
    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: 'c1',
            profileKey: 'api-a',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
          {
            id: 'c2',
            profileKey: 'api-b',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1/',
            methods: ['GET', 'POST'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/競合/);

    // 親子パス (/v1 vs /v1/reports)
    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: 'c1',
            profileKey: 'api-parent',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
          {
            id: 'c2',
            profileKey: 'api-child',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1/reports',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/競合/);

    // 部分文字列前方一致 (/v1 vs /v10)
    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: 'c1',
            profileKey: 'api-v1',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
          {
            id: 'c2',
            profileKey: 'api-v10',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v10',
            methods: ['GET'],
            secretHeaderNames: [],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/競合/);

    // 異なる HTTP メソッドなら共存できる
    const plan = buildProxySyncPlan({
      conditions: [
        {
          id: 'c1',
          profileKey: 'api-v1-get',
          memo: '',
          enabled: true,
          urlPrefix: 'https://api.example.com/v1',
          methods: ['GET'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
        {
          id: 'c2',
          profileKey: 'api-reports-post',
          memo: '',
          enabled: true,
          urlPrefix: 'https://api.example.com/v1/reports',
          methods: ['POST'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
      ],
      secretDrafts: {},
      previousTargets: [],
      reader: () => null,
    });
    expect(plan.upserts).toHaveLength(2);
    expect(plan.isFullDeletion).toBe(false);
  });

  it('新規秘匿ヘッダーの値が未入力、またはヘッダー名が大文字小文字違いで重複する場合はエラーを投げる', () => {
    const baseCondition: PluginCondition = {
      id: 'c1',
      profileKey: 'api-a',
      memo: '',
      enabled: true,
      urlPrefix: 'https://api.example.com',
      methods: ['GET'],
      secretHeaderNames: [],
      secretDataKeys: [],
    };

    expect(() =>
      buildProxySyncPlan({
        conditions: [baseCondition],
        secretDrafts: {
          c1: {
            headers: [{ id: 'h1', key: 'X-Api-Key', value: '', persistedKey: null }],
            data: [],
          },
        },
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/値を入力/);

    expect(() =>
      buildProxySyncPlan({
        conditions: [baseCondition],
        secretDrafts: {
          c1: {
            headers: [
              { id: 'h1', key: 'Authorization', value: 'v1', persistedKey: null },
              { id: 'h2', key: 'authorization', value: 'v2', persistedKey: null },
            ],
            data: [],
          },
        },
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/重複/);
  });

  it('buildInitialSecretDrafts は保存済みキー名のみ抽出し実値を state に含めない', () => {
    const conditions: PluginCondition[] = [
      {
        id: 'c1',
        profileKey: 'api-a',
        memo: '',
        enabled: true,
        urlPrefix: 'https://api.example.com',
        methods: ['GET'],
        secretHeaderNames: [],
        secretDataKeys: [],
      },
    ];

    const drafts = buildInitialSecretDrafts(conditions, () => ({
      headers: { Authorization: 'Bearer super-secret' },
      data: { token: 'secret-token' },
    }));

    expect(drafts.c1?.headers).toHaveLength(1);
    expect(drafts.c1?.headers[0]).toMatchObject({
      key: 'Authorization',
      value: '',
      persistedKey: 'Authorization',
    });
    expect(drafts.c1?.data[0]).toMatchObject({
      key: 'token',
      value: '',
      persistedKey: 'token',
    });
  });

  it('extractPersistedTargets は旧バージョンで登録済みの既知秘密 URL もクリーンアップ対象として抽出する', () => {
    const legacyConditions: PluginCondition[] = [
      {
        id: 'legacy-slack',
        profileKey: 'slack-webhook',
        memo: '',
        enabled: true,
        urlPrefix: 'https://hooks.slack.com/services/T000/B000/XXXX',
        methods: ['POST'],
        secretHeaderNames: [],
        secretDataKeys: [],
      },
    ];

    const targets = extractPersistedTargets(legacyConditions);
    expect(targets).toEqual([
      {
        conditionId: 'legacy-slack',
        urlPrefix: 'https://hooks.slack.com/services/T000/B000/XXXX',
        methods: ['POST'],
      },
    ]);

    // 初期状態へリセットして保存した場合、旧 Slack Webhook の setProxyConfig も削除対象に載る
    const plan = buildProxySyncPlan({
      conditions: [
        {
          id: 'empty-1',
          profileKey: '',
          memo: '',
          enabled: true,
          urlPrefix: '',
          methods: ['GET'],
          secretHeaderNames: [],
          secretDataKeys: [],
        },
      ],
      secretDrafts: {},
      previousTargets: targets,
      reader: () => null,
    });
    expect(plan.deletions).toEqual([
      { url: 'https://hooks.slack.com/services/T000/B000/XXXX', method: 'POST' },
    ]);
    expect(plan.isFullDeletion).toBe(true);
  });

  it('buildProxySyncPlan は既存シークレット引き継ぎ時の getProxyConfig 読み取り失敗を SNAPSHOT_READ_FAILED として送出する', () => {
    expect(() =>
      buildProxySyncPlan({
        conditions: [
          {
            id: 'c1',
            profileKey: 'example',
            memo: '',
            enabled: true,
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
            secretHeaderNames: ['Authorization'],
            secretDataKeys: [],
          },
        ],
        secretDrafts: {
          c1: {
            headers: [{ id: 'h1', key: 'Authorization', value: '', persistedKey: 'Authorization' }],
            data: [],
          },
        },
        previousTargets: [
          {
            conditionId: 'c1',
            urlPrefix: 'https://api.example.com/v1',
            methods: ['GET'],
          },
        ],
        readProxy: () => ({ status: 'error', error: new Error('getProxyConfig failed') }),
      })
    ).toThrow(ProxyTransactionError);
  });

  it('saveProxyConfig はコールバックが呼ばれない場合に ProxySaveTimeoutError で reject する', async () => {
    vi.useFakeTimers();
    const originalSetProxyConfig = kintone.plugin.app.setProxyConfig;
    kintone.plugin.app.setProxyConfig = vi.fn();

    try {
      const promise = saveProxyConfig('https://api.example.com/', 'GET', {}, {}, 50);
      vi.advanceTimersByTime(60);
      await expect(promise).rejects.toBeInstanceOf(ProxySaveTimeoutError);
    } finally {
      kintone.plugin.app.setProxyConfig = originalSetProxyConfig;
      vi.useRealTimers();
    }
  });

  it('runWithSaveTimeout は通常設定保存が応答しない場合に ProxySaveTimeoutError を投げる', async () => {
    vi.useFakeTimers();
    try {
      const promise = runWithSaveTimeout(() => new Promise<void>(() => {}), 'pluginConfig', 50);
      vi.advanceTimersByTime(60);
      await expect(promise).rejects.toBeInstanceOf(ProxySaveTimeoutError);
    } finally {
      vi.useRealTimers();
    }
  });

  it('readProxyConfigDetailed は取得成功・未登録・読み取り失敗を明確に区別する', () => {
    const originalGetProxyConfig = kintone.plugin.app.getProxyConfig;
    try {
      kintone.plugin.app.getProxyConfig = vi.fn(() => ({
        headers: { Authorization: 'Bearer tok' },
        data: {},
      })) as unknown as typeof kintone.plugin.app.getProxyConfig;
      expect(readProxyConfigDetailed('https://api.example.com/v1', 'GET')).toEqual({
        status: 'found',
        payload: { headers: { Authorization: 'Bearer tok' }, data: {} },
      });

      kintone.plugin.app.getProxyConfig = vi.fn(
        () => null
      ) as unknown as typeof kintone.plugin.app.getProxyConfig;
      expect(readProxyConfigDetailed('https://api.example.com/v1', 'GET')).toEqual({
        status: 'not_found',
      });

      kintone.plugin.app.getProxyConfig = vi.fn(() => {
        throw new Error('permission denied');
      }) as unknown as typeof kintone.plugin.app.getProxyConfig;
      const errResult = readProxyConfigDetailed('https://api.example.com/v1', 'GET');
      expect(errResult.status).toBe('error');
    } finally {
      kintone.plugin.app.getProxyConfig = originalGetProxyConfig;
    }
  });
});

describe('executeProxySyncTransaction', () => {
  const sampleConfig: PluginConfig = {
    version: 1,
    conditions: [
      {
        id: 'c1',
        profileKey: 'api-a',
        memo: '',
        enabled: true,
        urlPrefix: 'https://api.example.com/v1',
        methods: ['GET'],
        secretHeaderNames: ['Authorization'],
        secretDataKeys: [],
      },
    ],
  };

  it('保存前の既存プロキシ設定読み取りに失敗した場合は一切書き込まずに SNAPSHOT_READ_FAILED で中断する', async () => {
    const saveProxy = vi.fn(async () => {});
    const savePluginConfig = vi.fn(async () => {});

    await expect(
      executeProxySyncTransaction({
        plan: {
          normalizedConditions: sampleConfig.conditions,
          upserts: [
            {
              url: 'https://api.example.com/v1',
              method: 'GET',
              headers: { Authorization: 'Bearer new' },
              data: {},
            },
          ],
          deletions: [],
          nextPersistedTargets: [],
          isFullDeletion: false,
        },
        nextConfig: sampleConfig,
        readProxy: () => ({ status: 'error', error: new Error('read failed') }),
        saveProxy,
        savePluginConfig,
      })
    ).rejects.toMatchObject({
      code: 'SNAPSHOT_READ_FAILED',
      inconsistent: false,
    });

    expect(saveProxy).not.toHaveBeenCalled();
    expect(savePluginConfig).not.toHaveBeenCalled();
  });

  it('storePluginConfig が失敗した場合は確定済みスナップショットで全プロキシ設定を逆順ロールバックする', async () => {
    const snapshots = new Map<string, ProxyConfigReadResult>([
      [
        'GET\0https://api.example.com/v1',
        { status: 'found', payload: { headers: { Authorization: 'Bearer old-v1' }, data: {} } },
      ],
      [
        'DELETE\0https://api.example.com/old',
        { status: 'found', payload: { headers: { 'X-Old': 'secret' }, data: {} } },
      ],
    ]);

    const saveProxy = vi.fn(async () => {});
    const savePluginConfig = vi.fn(async () => {
      throw new Error('store failed');
    });

    await expect(
      executeProxySyncTransaction({
        plan: {
          normalizedConditions: sampleConfig.conditions,
          upserts: [
            {
              url: 'https://api.example.com/v1',
              method: 'GET',
              headers: { Authorization: 'Bearer new-v1' },
              data: {},
            },
          ],
          deletions: [{ url: 'https://api.example.com/old', method: 'DELETE' }],
          nextPersistedTargets: [],
          isFullDeletion: false,
        },
        nextConfig: sampleConfig,
        readProxy: (url, method) => snapshots.get(`${method}\0${url}`) ?? { status: 'not_found' },
        saveProxy,
        savePluginConfig,
      })
    ).rejects.toMatchObject({
      code: 'SAVE_FAILED_ROLLED_BACK',
      inconsistent: false,
    });

    // 1. upsert, 2. deletion, 3. rollback deletion, 4. rollback upsert
    expect(saveProxy).toHaveBeenNthCalledWith(
      3,
      'https://api.example.com/old',
      'DELETE',
      { 'X-Old': 'secret' },
      {}
    );
    expect(saveProxy).toHaveBeenNthCalledWith(
      4,
      'https://api.example.com/v1',
      'GET',
      { Authorization: 'Bearer old-v1' },
      {}
    );
  });

  it('saveProxy がタイムアウトした場合はタイムアウトした操作自体もロールバック対象に含め、不整合エラーを投げる', async () => {
    const saveProxy = vi
      .fn()
      .mockRejectedValueOnce(new ProxySaveTimeoutError('timeout', 'GET https://api.example.com/v1'))
      .mockResolvedValueOnce(undefined);
    const savePluginConfig = vi.fn(async () => {});

    let caught: unknown;
    try {
      await executeProxySyncTransaction({
        plan: {
          normalizedConditions: sampleConfig.conditions,
          upserts: [
            {
              url: 'https://api.example.com/v1',
              method: 'GET',
              headers: { Authorization: 'Bearer new' },
              data: {},
            },
          ],
          deletions: [],
          nextPersistedTargets: [],
          isFullDeletion: false,
        },
        nextConfig: sampleConfig,
        readProxy: () => ({
          status: 'found',
          payload: { headers: { Authorization: 'Bearer old' }, data: {} },
        }),
        saveProxy,
        savePluginConfig,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ProxyTransactionError);
    expect(caught).toMatchObject({
      code: 'SAVE_FAILED_INCONSISTENT',
      inconsistent: true,
      unknownResultOps: ['GET https://api.example.com/v1'],
      rollbackFailures: [],
    });
    // 2回目に元の値へロールバックが試行されていること
    expect(saveProxy).toHaveBeenNthCalledWith(
      2,
      'https://api.example.com/v1',
      'GET',
      { Authorization: 'Bearer old' },
      {}
    );
  });

  it('ロールバック失敗を握りつぶさず SAVE_FAILED_INCONSISTENT として報告する', async () => {
    const saveProxy = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('rollback failed'));
    const savePluginConfig = vi.fn(async () => {
      throw new Error('store failed');
    });

    let caught: unknown;
    try {
      await executeProxySyncTransaction({
        plan: {
          normalizedConditions: sampleConfig.conditions,
          upserts: [
            {
              url: 'https://api.example.com/v1',
              method: 'GET',
              headers: { Authorization: 'Bearer new' },
              data: {},
            },
          ],
          deletions: [],
          nextPersistedTargets: [],
          isFullDeletion: false,
        },
        nextConfig: sampleConfig,
        readProxy: () => ({ status: 'not_found' }),
        saveProxy,
        savePluginConfig,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ProxyTransactionError);
    expect(caught).toMatchObject({
      code: 'SAVE_FAILED_INCONSISTENT',
      inconsistent: true,
      rollbackFailures: ['GET https://api.example.com/v1'],
    });
  });

  it('storePluginConfig がタイムアウトした場合はロールバックした上で SAVE_FAILED_INCONSISTENT を投げる', async () => {
    const saveProxy = vi.fn(async () => {});
    const savePluginConfig = vi.fn(async () => {
      throw new ProxySaveTimeoutError('timeout', 'pluginConfig');
    });

    await expect(
      executeProxySyncTransaction({
        plan: {
          normalizedConditions: sampleConfig.conditions,
          upserts: [
            {
              url: 'https://api.example.com/v1',
              method: 'GET',
              headers: { Authorization: 'Bearer new' },
              data: {},
            },
          ],
          deletions: [],
          nextPersistedTargets: [],
          isFullDeletion: false,
        },
        nextConfig: sampleConfig,
        readProxy: () => ({ status: 'not_found' }),
        saveProxy,
        savePluginConfig,
      })
    ).rejects.toMatchObject({
      code: 'SAVE_FAILED_INCONSISTENT',
      inconsistent: true,
      unknownResultOps: ['pluginConfig'],
    });
  });
});
