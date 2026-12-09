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
  it('3アプリ連携・循環参照・共通マスタ重複・サブテーブル内ルックアップ・権限不足・アクションを正しく探索する', async () => {
    const db: Record<string, AppInspectionResult> = {
      '101': makeMockApp(
        '101',
        '案件管理',
        {
          レコード番号: {
            type: 'RECORD_NUMBER',
            code: 'レコード番号',
            label: 'レコード番号',
          },
          basic_group: {
            type: 'GROUP',
            code: 'basic_group',
            label: '基本情報',
          },
          calc_date: {
            type: 'CALC',
            code: 'calc_date',
            label: '算出日',
            format: 'DATE',
          },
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
              filterCond: 'due_date >= TODAY()',
            },
          },
        },
        {
          請求作成: { name: '請求作成', destApp: { app: '105' } },
        }
      ),
      '102': makeMockApp('102', '顧客マスタ', {
        parent_deal: {
          type: 'REFERENCE_TABLE',
          code: 'parent_deal',
          label: '関連案件',
          referenceTable: {
            relatedApp: { app: '101' },
            condition: { field: 'code', relatedField: 'customer' },
            filterCond: 'status != "失注"',
            sort: 'created_at desc',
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

    expect(new Set(inspectedIds).size).toBe(inspectedIds.length);
    expect(graph.truncatedByDepth).toBe(false);
    expect(graph.truncatedByLimit).toBe(false);

    // フィールド型が herita 標準型へ変換され sourceType も保持されていること
    // GROUP はレイアウト専用のため schema.json (normalizedFields) から除外され、$id が自動補完されること
    const node101 = graph.nodes.find((n) => n.sourceAppId === '101');
    expect(node101?.displayKeyFieldCode).toBe('レコード番号');
    expect(node101?.normalizedFields.find((f) => f.code === '$id')?.type).toBe('record_id');
    expect(node101?.normalizedFields.find((f) => f.code === 'レコード番号')?.type).toBe(
      'autonumber'
    );
    expect(node101?.normalizedFields.find((f) => f.code === 'basic_group')).toBeUndefined();
    expect(node101?.normalizedFields.find((f) => f.code === 'calc_date')).toMatchObject({
      type: 'date',
      computed: true,
    });
    expect(node101?.normalizedFields.find((f) => f.code === 'customer')?.type).toBe('reference');
    expect(node101?.normalizedFields.find((f) => f.code === 'customer')?.sourceType).toBe(
      'SINGLE_LINE_TEXT'
    );
    expect(node101?.normalizedFields.find((f) => f.code === 'items')?.type).toBe('subtable');

    const node104 = graph.nodes.find((n) => n.sourceAppId === '104');
    expect(node104?.accessible).toBe(false);
    expect(node104?.inaccessibleReason).toContain('403');

    const node105 = graph.nodes.find((n) => n.sourceAppId === '105');
    expect(node105?.isActionOnlyReference).toBe(true);
    expect(node105?.isDirectDataReference).toBe(false);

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

    const plan = buildArchivePlanFromSelection(graph, computeSelectionByPreset(graph, 'root-only'));
    expect(plan.selectedNodes.map((n) => n.sourceAppId)).toEqual(['101']);
    expect(plan.archiveCollectionIdBySourceId.get('101')).toBe('c001');

    const relTo104 = plan.relations.find((r) => r.targets[0]?.sourceCollectionId === '104');
    expect(relTo104?.targets[0]?.status).toBe('inaccessible');
    expect(relTo104?.join).toEqual([
      {
        sourceKey: { kind: 'field', fieldCode: 'customer' },
        targetKey: { kind: 'field', fieldCode: 'customer' },
      },
    ]);
    expect(relTo104?.sourceFilter?.evaluable).toBe(false);

    const relTo102 = plan.relations.find((r) => r.targets[0]?.sourceCollectionId === '102');
    expect(relTo102?.targets[0]?.status).toBe('not_included');
    expect(relTo102?.targets[0]?.key).toEqual({ kind: 'field', fieldCode: 'code' });
    expect(relTo102?.fieldMappings).toEqual([
      { sourceFieldCode: 'customer_name', targetFieldCode: 'name' },
    ]);

    // action リレーションは仮想フィールドを持たないため name に格納し source.fieldCode を省略すること
    const relTo105 = plan.relations.find((r) => r.targets[0]?.sourceCollectionId === '105');
    expect(relTo105?.type).toBe('action');
    expect(relTo105?.name).toBe('請求作成');
    expect(relTo105?.source.fieldCode).toBeUndefined();

    const ex104 = plan.excludedCollections.find((e) => e.sourceCollectionId === '104');
    expect(ex104?.reason).toBe('inaccessible');
    const ex102 = plan.excludedCollections.find((e) => e.sourceCollectionId === '102');
    expect(ex102?.reason).toBe('not_selected');

    // direct-refs 選択時に 102 -> 101 の relatedRecords の構造化 filter / sourceFilter / sort / join が反映されること
    const directPlan = buildArchivePlanFromSelection(
      graph,
      computeSelectionByPreset(graph, 'direct-refs')
    );
    const relFrom102To101 = directPlan.relations.find(
      (r) =>
        r.source.archiveCollectionId === directPlan.archiveCollectionIdBySourceId.get('102') &&
        r.targets[0]?.sourceCollectionId === '101'
    );
    expect(relFrom102To101?.type).toBe('relatedRecords');
    expect(relFrom102To101?.targets[0]?.status).toBe('included');
    expect(relFrom102To101?.targets[0]?.archiveCollectionId).toBe(
      directPlan.archiveCollectionIdBySourceId.get('101')
    );
    expect(relFrom102To101?.join).toEqual([
      {
        sourceKey: { kind: 'field', fieldCode: 'code' },
        targetKey: { kind: 'field', fieldCode: 'customer' },
      },
    ]);
    expect(relFrom102To101?.filter).toEqual({
      op: 'neq',
      fieldCode: 'status',
      value: '失注',
    });
    expect(relFrom102To101?.sourceFilter).toEqual({
      dialect: 'kintone',
      expression: 'status != "失注"',
      evaluable: true,
    });
    expect(relFrom102To101?.sort).toEqual([{ fieldCode: 'created_at', direction: 'desc' }]);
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

  it('起点から action で参照されるアプリに別経路の lookup が合流しても連鎖探索が欠落しない', async () => {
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
          normalizedFields: [{ code: 'f1', label: '添付', type: 'file', sourceType: 'FILE' }],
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
          normalizedFields: [
            { code: 'name', label: '名称', type: 'text', sourceType: 'SINGLE_LINE_TEXT' },
          ],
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
