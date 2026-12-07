import { describe, expect, it } from 'vitest';
import {
  type AppInspectionResult,
  buildArchivePlanFromSelection,
  computeSelectionByPreset,
  discoverRelationGraph,
  estimateApiUsage,
} from './discoverer';

const makeMockApp = (
  appId: string,
  appName: string,
  properties: Record<string, unknown>,
  actions?: Record<string, unknown>,
  expectedRecordCount = 100
): AppInspectionResult => ({
  sourceAppId: appId,
  guestSpaceId: null,
  appName,
  isAppAdmin: true,
  schemaRevision: '1',
  expectedRecordCount,
  formFieldsRaw: { properties, revision: '1' },
  actionsRaw: actions ? { actions, revision: '1' } : undefined,
  warnings: [],
});

describe('relation-engine discoverer', () => {
  it('3アプリ連携・循環参照・共通マスタ重複・サブテーブル内ルックアップ・権限不足・アプリアクションを正しく探索する', async () => {
    const db: Record<string, AppInspectionResult> = {
      // 起点 101 -> ルックアップ 102, サブテーブル内ルックアップ 103, 関連レコード 104(権限不足), アクション 105
      '101': makeMockApp(
        '101',
        '案件管理',
        {
          customer: {
            type: 'SINGLE_LINE_TEXT',
            code: 'customer',
            label: '顧客コード',
            lookup: {
              relatedApp: { app: '102' },
              relatedKeyField: 'code',
              fieldMappings: [{ field: 'customer_name', relatedField: 'name' }],
            },
          },
          items: {
            type: 'SUBTABLE',
            code: 'items',
            label: '明細',
            fields: {
              product: {
                type: 'SINGLE_LINE_TEXT',
                code: 'product',
                label: '商品コード',
                lookup: {
                  relatedApp: { app: '103' },
                  relatedKeyField: 'sku',
                  fieldMappings: [],
                },
              },
            },
          },
          secret_links: {
            type: 'REFERENCE_TABLE',
            code: 'secret_links',
            label: '機密契約',
            referenceTable: {
              relatedApp: { app: '104' },
              condition: { field: 'customer', relatedField: 'customer' },
            },
          },
        },
        {
          請求作成: { name: '請求作成', destApp: { app: '105' } },
        }
      ),
      // 102 -> 101 への循環参照 + 共通マスタ 103 への重複参照
      '102': makeMockApp('102', '顧客マスタ', {
        parent_deal: {
          type: 'REFERENCE_TABLE',
          code: 'parent_deal',
          label: '関連案件',
          referenceTable: {
            relatedApp: { app: '101' },
            condition: { field: 'code', relatedField: 'customer' },
          },
        },
        default_product: {
          type: 'SINGLE_LINE_TEXT',
          code: 'default_product',
          label: '標準商品',
          lookup: {
            relatedApp: { app: '103' },
            relatedKeyField: 'sku',
            fieldMappings: [],
          },
        },
      }),
      '103': makeMockApp('103', '商品マスタ', {}),
      '105': makeMockApp('105', '請求管理', {}),
    };

    const inspectedIds: string[] = [];
    const graph = await discoverRelationGraph({
      sourceSystemId: 's001',
      rootAppId: '101',
      guestSpaceId: null,
      maxDepth: 3,
      maxApps: 20,
      inspectApp: async (appId) => {
        inspectedIds.push(appId);
        const found = db[appId];
        if (!found) {
          throw new Error('403 Forbidden: 権限がありません');
        }
        return { result: found, apiCalls: 5 };
      },
    });

    // 循環・重複があっても各ノードは最大 1 回のみ検査される
    expect(new Set(inspectedIds).size).toBe(inspectedIds.length);
    expect(graph.truncatedByDepth).toBe(false);
    expect(graph.truncatedByLimit).toBe(false);

    // 権限不足の 104 は accessible: false として保持される
    const node104 = graph.nodes.find((n) => n.sourceAppId === '104');
    expect(node104?.accessible).toBe(false);
    expect(node104?.inaccessibleReason).toContain('403');

    // アプリアクションのみの 105 は isActionOnlyReference: true、直接データ参照には入らない
    const node105 = graph.nodes.find((n) => n.sourceAppId === '105');
    expect(node105?.isActionOnlyReference).toBe(true);
    expect(node105?.isDirectDataReference).toBe(false);

    // プリセット検証
    expect([...computeSelectionByPreset(graph, 'root-only')]).toEqual(['101']);
    expect([...computeSelectionByPreset(graph, 'direct-refs')].sort()).toEqual([
      '101',
      '102',
      '103',
    ]);
    expect([...computeSelectionByPreset(graph, 'all-discovered')].sort()).toEqual([
      '101',
      '102',
      '103',
      '105',
    ]);

    // 起点のみ選択した場合の relations と excludedApps 検証
    const plan = buildArchivePlanFromSelection(graph, computeSelectionByPreset(graph, 'root-only'));
    expect(plan.selectedNodes.map((n) => n.sourceAppId)).toEqual(['101']);
    expect(plan.archiveAppIdBySourceId.get('101')).toBe('a001');

    const relTo104 = plan.relations.find((r) => r.target.sourceAppId === '104');
    expect(relTo104?.status).toBe('inaccessible');
    const relTo102 = plan.relations.find((r) => r.target.sourceAppId === '102');
    expect(relTo102?.status).toBe('not_included');

    const ex104 = plan.excludedApps.find((e) => e.sourceAppId === '104');
    expect(ex104?.reason).toBe('inaccessible');
    const ex102 = plan.excludedApps.find((e) => e.sourceAppId === '102');
    expect(ex102?.reason).toBe('not_selected');
  });

  it('探索深度上限に達したとき truncatedByDepth が true になり対象ノードが depth_limit 記録される', async () => {
    const graph = await discoverRelationGraph({
      sourceSystemId: 's001',
      rootAppId: '1',
      guestSpaceId: null,
      maxDepth: 1,
      inspectApp: async (appId) => {
        if (appId === '1') {
          return {
            apiCalls: 3,
            result: makeMockApp('1', 'App1', {
              ref2: {
                type: 'SINGLE_LINE_TEXT',
                code: 'ref2',
                lookup: { relatedApp: { app: '2' }, relatedKeyField: 'k', fieldMappings: [] },
              },
            }),
          };
        }
        return {
          apiCalls: 3,
          result: makeMockApp('2', 'App2', {
            ref3: {
              type: 'SINGLE_LINE_TEXT',
              code: 'ref3',
              lookup: { relatedApp: { app: '3' }, relatedKeyField: 'k', fieldMappings: [] },
            },
          }),
        };
      },
    });

    expect(graph.truncatedByDepth).toBe(true);
    expect(graph.appliedMaxDepth).toBe(1);
    const node3 = graph.nodes.find((n) => n.sourceAppId === '3');
    expect(node3?.truncatedReason).toBe('depth_limit');
  });

  it('起点から appAction で参照されるアプリに別経路の lookup が合流しても連鎖探索が欠落しない', async () => {
    const db: Record<string, AppInspectionResult> = {
      '1': makeMockApp(
        '1',
        'A',
        {
          toC: {
            type: 'SINGLE_LINE_TEXT',
            code: 'toC',
            lookup: { relatedApp: { app: '3' }, relatedKeyField: 'k', fieldMappings: [] },
          },
        },
        { toB: { name: 'toB', destApp: { app: '2' } } }
      ),
      '2': makeMockApp('2', 'B', {
        toD: {
          type: 'SINGLE_LINE_TEXT',
          code: 'toD',
          lookup: { relatedApp: { app: '4' }, relatedKeyField: 'k', fieldMappings: [] },
        },
      }),
      '3': makeMockApp('3', 'C', {
        toB: {
          type: 'SINGLE_LINE_TEXT',
          code: 'toB',
          lookup: { relatedApp: { app: '2' }, relatedKeyField: 'k', fieldMappings: [] },
        },
      }),
      '4': makeMockApp('4', 'D', {}),
    };

    const graph = await discoverRelationGraph({
      sourceSystemId: 's001',
      rootAppId: '1',
      guestSpaceId: null,
      maxDepth: 4,
      maxApps: 10,
      inspectApp: async (appId) => ({ result: db[appId]!, apiCalls: 2 }),
    });

    const ids = graph.nodes.filter((n) => n.accessible).map((n) => n.sourceAppId);
    expect(ids.sort()).toEqual(['1', '2', '3', '4']);
    expect(graph.nodes.find((n) => n.sourceAppId === '2')?.isActionOnlyReference).toBe(false);
  });

  it('APIリクエスト推定と日次上限超過・アプリ単位の添付有無が正しく計算される', () => {
    const estimate = estimateApiUsage({
      selectedNodes: [
        {
          nodeKey: 's001:default:1',
          sourceAppId: '1',
          guestSpaceId: null,
          depth: 0,
          isRoot: true,
          accessible: true,
          appName: '大量アプリ',
          isAppAdmin: true,
          schemaRevision: '1',
          expectedRecordCount: 6_000_000,
          normalizedFields: [{ code: 'f1', label: '添付', type: 'FILE' }],
          warnings: [],
          isDirectDataReference: false,
          isActionOnlyReference: false,
        },
        {
          nodeKey: 's001:default:2',
          sourceAppId: '2',
          guestSpaceId: null,
          depth: 1,
          isRoot: false,
          accessible: true,
          appName: '添付なしマスタ',
          isAppAdmin: true,
          schemaRevision: '1',
          expectedRecordCount: 10,
          normalizedFields: [{ code: 'name', label: '名称', type: 'SINGLE_LINE_TEXT' }],
          warnings: [],
          isDirectDataReference: true,
          isActionOnlyReference: false,
        },
      ],
      dailyLimitPerApp: 10_000,
      includeAttachments: true,
    });

    expect(estimate.perApp[0]?.exceedsDailyLimit).toBe(true);
    expect(estimate.perApp[0]?.hasAttachmentFields).toBe(true);
    expect(estimate.perApp[1]?.hasAttachmentFields).toBe(false);
    expect(estimate.hasAttachmentFields).toBe(true);
  });
});
