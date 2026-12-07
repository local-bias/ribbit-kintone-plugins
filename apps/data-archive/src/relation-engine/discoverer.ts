import {
  type ArchiveRelation,
  type ExcludedAppManifestEntry,
  formatArchiveAppId,
  formatRelationId,
  type NormalizedField,
  type RelationIncludeStatus,
  type RelationType,
} from '../archive-format';
import { extractAppActionRelations, extractFieldsAndRelations } from './extractor';

export type AppInspectionResult = {
  sourceAppId: string;
  guestSpaceId: string | null;
  appName: string;
  description?: string;
  isAppAdmin: boolean;
  schemaRevision: string | null;
  expectedRecordCount: number | null;
  formFieldsRaw: { properties: Record<string, unknown>; revision?: string };
  layoutRaw?: unknown;
  viewsRaw?: unknown;
  appSettingsRaw?: unknown;
  actionsRaw?: { actions?: Record<string, unknown>; revision?: string };
  warnings: string[];
};

export type DiscoveredAppNode = {
  nodeKey: string;
  sourceAppId: string;
  guestSpaceId: string | null;
  depth: number;
  isRoot: boolean;
  accessible: boolean;
  inaccessibleReason?: string;
  truncatedReason?: 'depth_limit' | 'node_limit';
  appName: string;
  description?: string;
  isAppAdmin: boolean;
  schemaRevision: string | null;
  expectedRecordCount: number | null;
  normalizedFields: NormalizedField[];
  sourceSchema?: unknown;
  layout?: unknown;
  views?: unknown;
  appSettings?: unknown;
  actions?: unknown;
  warnings: string[];
  /** ルックアップまたは関連レコード一覧による直接参照先（推奨候補） */
  isDirectDataReference: boolean;
  /** アプリアクションのみから参照されているか */
  isActionOnlyReference: boolean;
};

export type DiscoveredRelationEdge = {
  type: RelationType;
  sourceAppId: string;
  fieldCode: string;
  subtableCode?: string;
  targetAppId: string;
  targetFieldCode?: string;
  sourceJoinFieldCode?: string;
  filter?: string;
  sort?: string;
  displayFields?: string[];
  rawDefinition: unknown;
};

export type DiscoveredGraph = {
  sourceSystemId: string;
  rootAppId: string;
  appliedMaxDepth: number;
  appliedMaxApps: number;
  nodes: DiscoveredAppNode[];
  edges: DiscoveredRelationEdge[];
  truncatedByDepth: boolean;
  truncatedByLimit: boolean;
  inspectionApiCalls: number;
};

export type DiscoverRelationGraphParams = {
  sourceSystemId: string;
  rootAppId: string;
  guestSpaceId: string | null;
  maxDepth?: number;
  maxApps?: number;
  signal?: AbortSignal;
  inspectApp: (
    appId: string,
    guestSpaceId: string | null,
    signal?: AbortSignal
  ) => Promise<{ result: AppInspectionResult; apiCalls: number }>;
  onProgress?: (info: { visitedCount: number; queuedCount: number; currentAppId: string }) => void;
};

export const makeNodeKey = (
  sourceSystemId: string,
  guestSpaceId: string | null,
  appId: string
): string => `${sourceSystemId}:${guestSpaceId ?? 'default'}:${appId}`;

const createTruncatedNode = (params: {
  nodeKey: string;
  sourceAppId: string;
  guestSpaceId: string | null;
  depth: number;
  reason: 'depth_limit' | 'node_limit';
  isActionOnlyReference: boolean;
}): DiscoveredAppNode => ({
  nodeKey: params.nodeKey,
  sourceAppId: params.sourceAppId,
  guestSpaceId: params.guestSpaceId,
  depth: params.depth,
  isRoot: false,
  accessible: false,
  truncatedReason: params.reason,
  appName: `アプリ #${params.sourceAppId}`,
  isAppAdmin: false,
  schemaRevision: null,
  expectedRecordCount: null,
  normalizedFields: [],
  warnings: [],
  isDirectDataReference: false,
  isActionOnlyReference: params.isActionOnlyReference,
});

/**
 * 起点アプリからルックアップ・関連レコード一覧を再帰探索し、関連グラフを構築する（2フェーズ BFS）。
 * - フェーズ 1: ルックアップ・関連レコード一覧を優先して `maxDepth` / `maxApps` の枠内で完全に再帰探索する。
 *   循環・重複を安全に処理し、各アプリは最大 1 回のみ検査する。
 * - フェーズ 2: フェーズ 1 で記録されたアプリアクション参照先のうち未訪問ノードを、余剰枠でのみ 1 段メタ検査する
 *   （アプリアクション先からのさらなる連鎖探索は行わず、データ参照の探索枠を圧迫しない）。
 * - 権限不足・削除済みアプリは `accessible: false` の未解決ノードとして保持する。
 */
export const discoverRelationGraph = async (
  params: DiscoverRelationGraphParams
): Promise<DiscoveredGraph> => {
  const maxDepth = Math.max(0, params.maxDepth ?? 3);
  const maxApps = Math.max(1, params.maxApps ?? 20);

  const nodesByKey = new Map<string, DiscoveredAppNode>();
  const edges: DiscoveredRelationEdge[] = [];
  const directDataRefIds = new Set<string>();
  const nonActionRefIds = new Set<string>();
  const actionRefIds = new Set<string>();

  type QueueItem = {
    appId: string;
    depth: number;
  };

  const dataQueue: QueueItem[] = [{ appId: params.rootAppId, depth: 0 }];
  const actionOnlyCandidates: QueueItem[] = [];
  const visitedKeys = new Set<string>();
  let truncatedByDepth = false;
  let truncatedByLimit = false;
  let inspectionApiCalls = 0;

  // フェーズ 1: ルックアップ・関連レコード一覧の優先 BFS
  while (dataQueue.length > 0) {
    if (params.signal?.aborted) {
      throw new DOMException('Discovery aborted', 'AbortError');
    }

    const current = dataQueue.shift();
    if (!current) continue;
    const nodeKey = makeNodeKey(params.sourceSystemId, params.guestSpaceId, current.appId);
    if (visitedKeys.has(nodeKey)) {
      continue;
    }

    if (visitedKeys.size >= maxApps) {
      truncatedByLimit = true;
      if (!nodesByKey.has(nodeKey)) {
        nodesByKey.set(
          nodeKey,
          createTruncatedNode({
            nodeKey,
            sourceAppId: current.appId,
            guestSpaceId: params.guestSpaceId,
            depth: current.depth,
            reason: 'node_limit',
            isActionOnlyReference: false,
          })
        );
      }
      continue;
    }

    visitedKeys.add(nodeKey);
    params.onProgress?.({
      visitedCount: visitedKeys.size,
      queuedCount: dataQueue.length,
      currentAppId: current.appId,
    });

    try {
      const { result, apiCalls } = await params.inspectApp(
        current.appId,
        params.guestSpaceId,
        params.signal
      );
      inspectionApiCalls += apiCalls;

      const { normalizedFields, relationCandidates } = extractFieldsAndRelations(
        result.formFieldsRaw.properties
      );
      const actionCandidates = extractAppActionRelations(result.actionsRaw?.actions);

      nodesByKey.set(nodeKey, {
        nodeKey,
        sourceAppId: result.sourceAppId,
        guestSpaceId: result.guestSpaceId,
        depth: current.depth,
        isRoot: current.depth === 0,
        accessible: true,
        appName: result.appName,
        description: result.description,
        isAppAdmin: result.isAppAdmin,
        schemaRevision: result.schemaRevision,
        expectedRecordCount: result.expectedRecordCount,
        normalizedFields,
        sourceSchema: result.formFieldsRaw,
        layout: result.layoutRaw,
        views: result.viewsRaw,
        appSettings: result.appSettingsRaw,
        actions: result.actionsRaw,
        warnings: [...result.warnings],
        isDirectDataReference: false,
        isActionOnlyReference: false,
      });

      for (const rel of relationCandidates) {
        edges.push({
          type: rel.type,
          sourceAppId: current.appId,
          fieldCode: rel.fieldCode,
          subtableCode: rel.subtableCode,
          targetAppId: rel.targetAppId,
          targetFieldCode: rel.targetFieldCode,
          sourceJoinFieldCode: rel.sourceJoinFieldCode,
          filter: rel.filter,
          sort: rel.sort,
          displayFields: rel.displayFields,
          rawDefinition: rel.rawDefinition,
        });

        nonActionRefIds.add(rel.targetAppId);
        if (current.depth === 0 && rel.targetAppId !== params.rootAppId) {
          directDataRefIds.add(rel.targetAppId);
        }

        const targetKey = makeNodeKey(params.sourceSystemId, params.guestSpaceId, rel.targetAppId);
        if (visitedKeys.has(targetKey)) continue;

        if (current.depth + 1 > maxDepth) {
          truncatedByDepth = true;
          if (!nodesByKey.has(targetKey)) {
            nodesByKey.set(
              targetKey,
              createTruncatedNode({
                nodeKey: targetKey,
                sourceAppId: rel.targetAppId,
                guestSpaceId: params.guestSpaceId,
                depth: current.depth + 1,
                reason: 'depth_limit',
                isActionOnlyReference: false,
              })
            );
          }
          continue;
        }

        dataQueue.push({ appId: rel.targetAppId, depth: current.depth + 1 });
      }

      for (const act of actionCandidates) {
        edges.push({
          type: 'appAction',
          sourceAppId: current.appId,
          fieldCode: act.fieldCode,
          targetAppId: act.targetAppId,
          rawDefinition: act.rawDefinition,
        });
        actionRefIds.add(act.targetAppId);

        if (current.depth + 1 <= maxDepth) {
          actionOnlyCandidates.push({ appId: act.targetAppId, depth: current.depth + 1 });
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      if (current.depth === 0) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      nodesByKey.set(nodeKey, {
        nodeKey,
        sourceAppId: current.appId,
        guestSpaceId: params.guestSpaceId,
        depth: current.depth,
        isRoot: false,
        accessible: false,
        inaccessibleReason: message,
        appName: `アプリ #${current.appId}`,
        isAppAdmin: false,
        schemaRevision: null,
        expectedRecordCount: null,
        normalizedFields: [],
        warnings: [`アプリ #${current.appId} の情報を取得できませんでした: ${message}`],
        isDirectDataReference: false,
        isActionOnlyReference: false,
      });
    }
  }

  // フェーズ 2: アプリアクション参照先の未訪問ノードを余剰枠でメタ検査（連鎖探索は行わない）
  for (let i = 0; i < actionOnlyCandidates.length; i++) {
    if (params.signal?.aborted) {
      throw new DOMException('Discovery aborted', 'AbortError');
    }

    const candidate = actionOnlyCandidates[i];
    if (!candidate) continue;
    const nodeKey = makeNodeKey(params.sourceSystemId, params.guestSpaceId, candidate.appId);
    if (visitedKeys.has(nodeKey)) {
      continue;
    }

    if (visitedKeys.size >= maxApps) {
      truncatedByLimit = true;
      if (!nodesByKey.has(nodeKey)) {
        nodesByKey.set(
          nodeKey,
          createTruncatedNode({
            nodeKey,
            sourceAppId: candidate.appId,
            guestSpaceId: params.guestSpaceId,
            depth: candidate.depth,
            reason: 'node_limit',
            isActionOnlyReference: true,
          })
        );
      }
      continue;
    }

    visitedKeys.add(nodeKey);
    params.onProgress?.({
      visitedCount: visitedKeys.size,
      queuedCount: actionOnlyCandidates.length - i - 1,
      currentAppId: candidate.appId,
    });

    try {
      const { result, apiCalls } = await params.inspectApp(
        candidate.appId,
        params.guestSpaceId,
        params.signal
      );
      inspectionApiCalls += apiCalls;

      const { normalizedFields } = extractFieldsAndRelations(result.formFieldsRaw.properties);

      nodesByKey.set(nodeKey, {
        nodeKey,
        sourceAppId: result.sourceAppId,
        guestSpaceId: result.guestSpaceId,
        depth: candidate.depth,
        isRoot: false,
        accessible: true,
        appName: result.appName,
        description: result.description,
        isAppAdmin: result.isAppAdmin,
        schemaRevision: result.schemaRevision,
        expectedRecordCount: result.expectedRecordCount,
        normalizedFields,
        sourceSchema: result.formFieldsRaw,
        layout: result.layoutRaw,
        views: result.viewsRaw,
        appSettings: result.appSettingsRaw,
        actions: result.actionsRaw,
        warnings: [...result.warnings],
        isDirectDataReference: false,
        isActionOnlyReference: true,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      nodesByKey.set(nodeKey, {
        nodeKey,
        sourceAppId: candidate.appId,
        guestSpaceId: params.guestSpaceId,
        depth: candidate.depth,
        isRoot: false,
        accessible: false,
        inaccessibleReason: message,
        appName: `アプリ #${candidate.appId}`,
        isAppAdmin: false,
        schemaRevision: null,
        expectedRecordCount: null,
        normalizedFields: [],
        warnings: [`アプリ #${candidate.appId} の情報を取得できませんでした: ${message}`],
        isDirectDataReference: false,
        isActionOnlyReference: true,
      });
    }
  }

  if (params.signal?.aborted) {
    throw new DOMException('Discovery aborted', 'AbortError');
  }

  const nodes = [...nodesByKey.values()]
    .map((node) => ({
      ...node,
      isDirectDataReference: node.accessible && directDataRefIds.has(node.sourceAppId),
      isActionOnlyReference:
        !node.isRoot &&
        actionRefIds.has(node.sourceAppId) &&
        !nonActionRefIds.has(node.sourceAppId),
    }))
    .sort((a, b) => {
      if (a.isRoot !== b.isRoot) return a.isRoot ? -1 : 1;
      if (a.depth !== b.depth) return a.depth - b.depth;
      return Number(a.sourceAppId) - Number(b.sourceAppId);
    });

  return {
    sourceSystemId: params.sourceSystemId,
    rootAppId: params.rootAppId,
    appliedMaxDepth: maxDepth,
    appliedMaxApps: maxApps,
    nodes,
    edges,
    truncatedByDepth,
    truncatedByLimit,
    inspectionApiCalls,
  };
};

export type SelectionPreset = 'root-only' | 'direct-refs' | 'all-discovered';

/**
 * 選択プリセットに応じた収録対象アプリID集合を返す。
 * - `root-only`（既定・初期選択）: 起点アプリのみ
 * - `direct-refs`（推奨候補）: 起点＋直接参照先（ルックアップ・関連レコード一覧）
 * - `all-discovered`: アクセス可能な全検出アプリ（アプリアクションのみの参照先も含む）
 */
export const computeSelectionByPreset = (
  graph: DiscoveredGraph,
  preset: SelectionPreset
): Set<string> => {
  const selected = new Set<string>([graph.rootAppId]);
  if (preset === 'root-only') {
    return selected;
  }
  for (const node of graph.nodes) {
    if (!node.accessible) continue;
    if (preset === 'direct-refs' && node.isDirectDataReference) {
      selected.add(node.sourceAppId);
    } else if (preset === 'all-discovered') {
      selected.add(node.sourceAppId);
    }
  }
  return selected;
};

/**
 * 選択されたアプリID集合から、アーカイブ内部IDマップ (`a001`..), `relations.json` 配列,
 * および未収録アプリ一覧 (`excludedApps`) を決定論的に生成する。
 */
export const buildArchivePlanFromSelection = (
  graph: DiscoveredGraph,
  selectedSourceAppIds: ReadonlySet<string>
): {
  selectedNodes: DiscoveredAppNode[];
  archiveAppIdBySourceId: Map<string, string>;
  relations: ArchiveRelation[];
  excludedApps: ExcludedAppManifestEntry[];
} => {
  const selectedNodes = graph.nodes.filter(
    (node) => node.accessible && (node.isRoot || selectedSourceAppIds.has(node.sourceAppId))
  );

  const archiveAppIdBySourceId = new Map<string, string>();
  selectedNodes.forEach((node, index) => {
    archiveAppIdBySourceId.set(node.sourceAppId, formatArchiveAppId(index));
  });

  const nodeBySourceId = new Map<string, DiscoveredAppNode>();
  for (const node of graph.nodes) {
    nodeBySourceId.set(node.sourceAppId, node);
  }

  const relations: ArchiveRelation[] = [];
  let relIndex = 0;

  for (const edge of graph.edges) {
    const sourceArchiveAppId = archiveAppIdBySourceId.get(edge.sourceAppId);
    if (!sourceArchiveAppId) continue;

    const targetArchiveAppId = archiveAppIdBySourceId.get(edge.targetAppId) ?? null;
    const targetNode = nodeBySourceId.get(edge.targetAppId);

    let status: RelationIncludeStatus;
    if (targetArchiveAppId) {
      status = 'included';
    } else if (targetNode && !targetNode.accessible && !targetNode.truncatedReason) {
      status = 'inaccessible';
    } else {
      status = 'not_included';
    }

    relations.push({
      id: formatRelationId(relIndex++),
      type: edge.type,
      source: {
        appId: sourceArchiveAppId,
        fieldCode: edge.fieldCode,
        ...(edge.subtableCode ? { subtableCode: edge.subtableCode } : {}),
      },
      target: {
        sourceSystemId: graph.sourceSystemId,
        sourceAppId: edge.targetAppId,
        guestSpaceId: targetNode?.guestSpaceId ?? null,
        ...(edge.targetFieldCode ? { fieldCode: edge.targetFieldCode } : {}),
      },
      ...(edge.sourceJoinFieldCode ? { sourceJoinFieldCode: edge.sourceJoinFieldCode } : {}),
      targetArchiveAppId,
      status,
      ...(edge.filter !== undefined ? { filter: edge.filter } : {}),
      ...(edge.sort !== undefined ? { sort: edge.sort } : {}),
      ...(edge.displayFields ? { displayFields: edge.displayFields } : {}),
      rawDefinition: edge.rawDefinition,
    });
  }

  const excludedApps: ExcludedAppManifestEntry[] = [];
  for (const node of graph.nodes) {
    if (archiveAppIdBySourceId.has(node.sourceAppId)) continue;
    const referencedBy = graph.edges
      .filter(
        (e) => e.targetAppId === node.sourceAppId && archiveAppIdBySourceId.has(e.sourceAppId)
      )
      .map((e) => ({
        sourceAppId: e.sourceAppId,
        relationType: e.type,
        fieldCode: e.fieldCode,
      }));

    if (referencedBy.length === 0) continue;

    let reason: ExcludedAppManifestEntry['reason'] = 'not_selected';
    if (node.truncatedReason === 'depth_limit') {
      reason = 'depth_limit';
    } else if (node.truncatedReason === 'node_limit') {
      reason = 'node_limit';
    } else if (!node.accessible) {
      reason = 'inaccessible';
    }

    excludedApps.push({
      sourceAppId: node.sourceAppId,
      guestSpaceId: node.guestSpaceId,
      appName: node.accessible ? node.appName : null,
      reason,
      referencedBy,
    });
  }

  return {
    selectedNodes,
    archiveAppIdBySourceId,
    relations,
    excludedApps,
  };
};

export type ApiUsageEstimate = {
  perApp: Array<{
    sourceAppId: string;
    appName: string;
    expectedRecordCount: number | null;
    estimatedRecordApiCalls: number;
    exceedsDailyLimit: boolean;
    hasAttachmentFields: boolean;
  }>;
  totalEstimatedApiCalls: number;
  maxSingleAppApiCalls: number;
  dailyLimitPerApp: number;
  hasUnknownRecordCount: boolean;
  hasAttachmentFields: boolean;
};

/**
 * 事前確認画面用の推定 API リクエスト数を算出する。
 * kintone の日次 API 上限（スタンダード 10,000 / ワイド 100,000）は「1アプリあたり」で計測される。
 */
export const estimateApiUsage = (params: {
  selectedNodes: readonly DiscoveredAppNode[];
  dailyLimitPerApp: number;
  rootExpectedCountOverride?: number | null;
  includeAttachments: boolean;
}): ApiUsageEstimate => {
  const perApp = params.selectedNodes.map((node) => {
    const count =
      node.isRoot && params.rootExpectedCountOverride !== undefined
        ? params.rootExpectedCountOverride
        : node.expectedRecordCount;
    // カーソル作成(1) + 500件ごとの取得 + カーソル削除(1) + 探索メタ分(目安6)
    const cursorFetches = count !== null ? Math.max(1, Math.ceil(count / 500)) : 1;
    const estimatedRecordApiCalls = 6 + 2 + cursorFetches;
    const appHasAttachmentFields =
      params.includeAttachments &&
      node.normalizedFields.some(
        (f) => f.type === 'FILE' || (f.subtableFields?.some((sf) => sf.type === 'FILE') ?? false)
      );
    return {
      sourceAppId: node.sourceAppId,
      appName: node.appName,
      expectedRecordCount: count,
      estimatedRecordApiCalls,
      exceedsDailyLimit: estimatedRecordApiCalls > params.dailyLimitPerApp,
      hasAttachmentFields: appHasAttachmentFields,
    };
  });

  return {
    perApp,
    totalEstimatedApiCalls: perApp.reduce((sum, item) => sum + item.estimatedRecordApiCalls, 0),
    maxSingleAppApiCalls: perApp.reduce(
      (max, item) => Math.max(max, item.estimatedRecordApiCalls),
      0
    ),
    dailyLimitPerApp: params.dailyLimitPerApp,
    hasUnknownRecordCount: perApp.some((item) => item.expectedRecordCount === null),
    hasAttachmentFields: perApp.some((item) => item.hasAttachmentFields),
  };
};
