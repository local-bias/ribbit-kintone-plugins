import { describe, expect, it, vi } from 'vitest';
import type { PluginCondition, ProxyHttpMethod } from '@/schema/plugin-config';
import {
  buildInitialSecretDrafts,
  buildProxySyncPlan,
  type ConditionSecretDraft,
  type PersistedProxyTarget,
  type ProxyConfigPayload,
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
  });

  it('異なるプロファイル間で末尾スラッシュ違いを含む同一の (urlPrefix, method) が重複した場合はエラーを投げる', () => {
    const conditions: PluginCondition[] = [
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
    ];

    expect(() =>
      buildProxySyncPlan({
        conditions,
        secretDrafts: {},
        previousTargets: [],
        reader: () => null,
      })
    ).toThrow(/重複/);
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

  it('saveProxyConfig はコールバックが呼ばれない場合にタイムアウトで reject する', async () => {
    vi.useFakeTimers();
    const originalSetProxyConfig = kintone.plugin.app.setProxyConfig;
    kintone.plugin.app.setProxyConfig = vi.fn();

    try {
      const promise = saveProxyConfig('https://api.example.com/', 'GET', {}, {}, 50);
      vi.advanceTimersByTime(60);
      await expect(promise).rejects.toThrow(/タイムアウト/);
    } finally {
      kintone.plugin.app.setProxyConfig = originalSetProxyConfig;
      vi.useRealTimers();
    }
  });
});
