import {
  type ArchiveRelation,
  type ExcludedCollectionManifestEntry,
  formatArchiveCollectionId,
  formatRelationId,
  type KnownRelationType,
  type NormalizedField,
  type RelationFieldMapping,
  type RelationFilterExpr,
  type RelationIncludeStatus,
  type RelationJoinCondition,
  type RelationKeyRef,
  type RelationSortClause,
  type RelationTarget,
  resolveFieldType,
  type SourceFilterMeta,
} from '@herita/archive-format';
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
  displayKeyFieldCode?: string | null;
  normalizedFields: NormalizedField[];
  sourceSchema?: unknown;
  layout?: unknown;
  views?: unknown;
  appSettings?: unknown;
  actions?: unknown;
  warnings: string[];
  isDirectDataReference: boolean;
  isActionOnlyReference: boolean;
};

export type DiscoveredRelationEdge = {
  type: KnownRelationType;
  sourceAppId: string;
  fieldCode?: string;
  name?: string;
  subtableCode?: string;
  targetAppId: string;
  targetFieldCode?: string;
  sourceJoinFieldCode?: string;
  fieldMappings?: RelationFieldMapping[];
  filter?: RelationFilterExpr;
  sourceFilter?: SourceFilterMeta;
  sort?: RelationSortClause[];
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

const toKintoneKeyRef = (fieldCode: string): RelationKeyRef =>
  fieldCode === '$id' ? { kind: 'record_id' } : { kind: 'field', fieldCode };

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
  displayKeyFieldCode: null,
  normalizedFields: [],
  warnings: [],
  isDirectDataReference: false,
  isActionOnlyReference: params.isActionOnlyReference,
});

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

      const { normalizedFields, displayKeyFieldCode, relationCandidates } =
        extractFieldsAndRelations(result.formFieldsRaw.properties);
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
        displayKeyFieldCode,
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
          fieldMappings: rel.fieldMappings,
          filter: rel.filter,
          sourceFilter: rel.sourceFilter,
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
          type: 'action',
          sourceAppId: current.appId,
          ...(act.name ? { name: act.name } : {}),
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
        displayKeyFieldCode: null,
        normalizedFields: [],
        warnings: [`アプリ #${current.appId} の情報を取得できませんでした: ${message}`],
        isDirectDataReference: false,
        isActionOnlyReference: false,
      });
    }
  }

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

      const { normalizedFields, displayKeyFieldCode } = extractFieldsAndRelations(
        result.formFieldsRaw.properties
      );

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
        displayKeyFieldCode,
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
        displayKeyFieldCode: null,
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
 * 選択されたアプリID集合から、アーカイブ内部コレクションIDマップ (`c001`..), `relations.json` 配列（正本 v1.0.0 形式）,
 * および未収録コレクション一覧 (`excludedCollections`) を決定論的に生成する。
 */
export const buildArchivePlanFromSelection = (
  graph: DiscoveredGraph,
  selectedSourceAppIds: ReadonlySet<string>
): {
  selectedNodes: DiscoveredAppNode[];
  archiveCollectionIdBySourceId: Map<string, string>;
  relations: ArchiveRelation[];
  excludedCollections: ExcludedCollectionManifestEntry[];
} => {
  const selectedNodes = graph.nodes.filter(
    (node) => node.accessible && (node.isRoot || selectedSourceAppIds.has(node.sourceAppId))
  );

  const archiveCollectionIdBySourceId = new Map<string, string>();
  selectedNodes.forEach((node, index) => {
    archiveCollectionIdBySourceId.set(node.sourceAppId, formatArchiveCollectionId(index));
  });

  const nodeBySourceId = new Map<string, DiscoveredAppNode>();
  for (const node of graph.nodes) {
    nodeBySourceId.set(node.sourceAppId, node);
  }

  const relations: ArchiveRelation[] = [];
  let relIndex = 0;

  for (const edge of graph.edges) {
    const sourceArchiveCollectionId = archiveCollectionIdBySourceId.get(edge.sourceAppId);
    if (!sourceArchiveCollectionId) continue;

    const targetArchiveCollectionId = archiveCollectionIdBySourceId.get(edge.targetAppId) ?? null;
    const targetNode = nodeBySourceId.get(edge.targetAppId);

    let status: RelationIncludeStatus;
    if (targetArchiveCollectionId) {
      status = 'included';
    } else if (targetNode && !targetNode.accessible && !targetNode.truncatedReason) {
      status = 'inaccessible';
    } else {
      status = 'not_included';
    }

    const target: RelationTarget = {
      sourceSystem: 'kintone',
      sourceSystemId: graph.sourceSystemId,
      sourceCollectionId: edge.targetAppId,
      namespace: targetNode?.guestSpaceId ?? null,
      archiveCollectionId: targetArchiveCollectionId,
      status,
      ...((edge.type === 'lookup' || edge.type === 'reference') && edge.targetFieldCode
        ? { key: toKintoneKeyRef(edge.targetFieldCode) }
        : {}),
    };

    const join: RelationJoinCondition[] | undefined =
      edge.type === 'relatedRecords' && edge.sourceJoinFieldCode && edge.targetFieldCode
        ? [
            {
              sourceKey: toKintoneKeyRef(edge.sourceJoinFieldCode),
              targetKey: toKintoneKeyRef(edge.targetFieldCode),
            },
          ]
        : undefined;

    relations.push({
      id: formatRelationId(relIndex++),
      type: edge.type,
      ...(edge.name ? { name: edge.name } : {}),
      ...(edge.type === 'lookup' ? { cardinality: 'one' as const } : {}),
      source: {
        archiveCollectionId: sourceArchiveCollectionId,
        ...(edge.fieldCode ? { fieldCode: edge.fieldCode } : {}),
        ...(edge.subtableCode ? { subtableCode: edge.subtableCode } : {}),
      },
      targets: [target],
      ...(join ? { join } : {}),
      ...(edge.fieldMappings && edge.fieldMappings.length > 0
        ? { fieldMappings: edge.fieldMappings }
        : {}),
      ...(edge.filter !== undefined ? { filter: edge.filter } : {}),
      ...(edge.sourceFilter !== undefined ? { sourceFilter: edge.sourceFilter } : {}),
      ...(edge.sort && edge.sort.length > 0 ? { sort: edge.sort } : {}),
      ...(edge.displayFields ? { displayFields: edge.displayFields } : {}),
      rawDefinition: edge.rawDefinition,
    });
  }

  const excludedCollections: ExcludedCollectionManifestEntry[] = [];
  for (const node of graph.nodes) {
    if (archiveCollectionIdBySourceId.has(node.sourceAppId)) continue;
    const referencedBy = graph.edges
      .filter(
        (e) =>
          e.targetAppId === node.sourceAppId && archiveCollectionIdBySourceId.has(e.sourceAppId)
      )
      .map((e) => ({
        sourceCollectionId: e.sourceAppId,
        namespace: nodeBySourceId.get(e.sourceAppId)?.guestSpaceId ?? null,
        relationType: e.type,
        ...(e.fieldCode ? { fieldCode: e.fieldCode } : {}),
      }));

    if (referencedBy.length === 0) continue;

    let reason: ExcludedCollectionManifestEntry['reason'] = 'not_selected';
    if (node.truncatedReason === 'depth_limit') {
      reason = 'depth_limit';
    } else if (node.truncatedReason === 'node_limit') {
      reason = 'node_limit';
    } else if (!node.accessible) {
      reason = 'inaccessible';
    }

    excludedCollections.push({
      sourceSystemId: graph.sourceSystemId,
      sourceCollectionId: node.sourceAppId,
      namespace: node.guestSpaceId,
      name: node.accessible ? node.appName : null,
      reason,
      referencedBy,
    });
  }

  return {
    selectedNodes,
    archiveCollectionIdBySourceId,
    relations,
    excludedCollections,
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
    const cursorFetches = count !== null ? Math.max(1, Math.ceil(count / 500)) : 1;
    const estimatedRecordApiCalls = 6 + 2 + cursorFetches;
    const appHasAttachmentFields =
      params.includeAttachments &&
      node.normalizedFields.some(
        (f) =>
          resolveFieldType(f.type) === 'file' ||
          (f.subtableFields?.some((sf) => resolveFieldType(sf.type) === 'file') ?? false)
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
