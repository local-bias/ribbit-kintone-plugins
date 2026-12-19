import {
  ARCHIVE_FORMAT_VERSION,
  ARCHIVE_RECOMMENDED_EXTENSION,
  type ArchiveManifest,
} from '@herita/archive-format';
import { sanitizeFilename } from '@repo/utils';
import { atom } from 'jotai';
import { nanoid } from 'nanoid';
import pkg from '@/../package.json';
import {
  ARCHIVE_GENERATOR_NAME,
  type ArchiveBuildProgress,
  type ArchiveCollectionArtifactInput,
  type ArchiveCollectionInput,
  type ArchiveSaveMode,
  type ArchiveSaveTarget,
  convertKintoneLayoutToNormalized,
  convertKintoneRecordToCanonical,
  convertKintoneViewsToNormalized,
  createArchiveEntriesGenerator,
  DEFAULT_ATTACHMENT_CONCURRENCY,
  openArchiveSaveTarget,
  pipeZipToTarget,
} from '@/archive-writer';
import {
  downloadKintoneAttachment,
  fetchAllRecordsWithCursorManaged,
  fetchExpectedRecordCount,
  inspectKintoneApp,
} from '@/kintone-adapter';
import { GUEST_SPACE_ID } from '@/lib/global';
import {
  buildArchivePlanFromSelection,
  computeSelectionByPreset,
  type DiscoveredGraph,
  discoverRelationGraph,
  estimateApiUsage,
  type SelectionPreset,
} from '@/relation-engine';
import { getDailyApiLimitForCourse, type PluginCondition } from '@/schema/plugin-config';

export type DesktopContext = {
  appId: string;
  viewId: string;
  queryCondition: string | null;
  condition: PluginCondition;
};

export type WizardStep = 'select' | 'confirm' | 'progress' | 'done';
export type RootScopeMode = 'all' | 'current-query';

export type ExportCompletedSummary = {
  manifest: ArchiveManifest;
  checksumCount: number;
  totalPayloadBytes: number;
  fileName: string;
  saveMode: ArchiveSaveMode;
};

let activeAbortController: AbortController | null = null;

export const abortActiveOperation = (): void => {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
};

export const desktopContextAtom = atom<DesktopContext | null>(null);
export const modalOpenAtom = atom<boolean>(false);
export const wizardStepAtom = atom<WizardStep>('select');

export const discoveryStatusAtom = atom<'idle' | 'loading' | 'ready' | 'error'>('idle');
export const discoveredGraphAtom = atom<DiscoveredGraph | null>(null);
export const discoveryErrorAtom = atom<string | null>(null);
export const discoveryProgressAtom = atom<{
  visitedCount: number;
  queuedCount: number;
  currentAppId: string;
} | null>(null);

export const maxDepthInputAtom = atom<number>(3);
export const maxAppsInputAtom = atom<number>(20);
export const selectedAppIdsAtom = atom<Set<string>>(new Set<string>());
export const rootScopeModeAtom = atom<RootScopeMode>('all');
export const rootFilteredCountAtom = atom<number | null>(null);
export const rootFilteredCountLoadingAtom = atom<boolean>(false);
export const includeAttachmentsAtom = atom<boolean>(true);

export const exportStartingAtom = atom<boolean>(false);
export const exportRunningAtom = atom<boolean>(false);
export const exportProgressAtom = atom<ArchiveBuildProgress | null>(null);
export const exportErrorAtom = atom<string | null>(null);
export const exportResultAtom = atom<ExportCompletedSummary | null>(null);

export const archivePlanAtom = atom((get) => {
  const graph = get(discoveredGraphAtom);
  if (!graph) return null;
  return buildArchivePlanFromSelection(graph, get(selectedAppIdsAtom));
});

export const apiEstimateAtom = atom((get) => {
  const ctx = get(desktopContextAtom);
  const plan = get(archivePlanAtom);
  if (!ctx || !plan) return null;

  const dailyLimitPerApp = getDailyApiLimitForCourse(ctx.condition.apiCourse);
  const rootScopeMode = get(rootScopeModeAtom);
  const rootFilteredCount = get(rootFilteredCountAtom);
  const includeAttachments = get(includeAttachmentsAtom);

  return estimateApiUsage({
    selectedNodes: plan.selectedNodes,
    dailyLimitPerApp,
    rootExpectedCountOverride: rootScopeMode === 'current-query' ? rootFilteredCount : undefined,
    includeAttachments,
  });
});

const buildSuggestedZipName = (appName: string, appId: string): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const safeName = sanitizeFilename(appName)
    .replace(/\s+/g, '_')
    .slice(0, 40)
    .replace(/^_+|_+$/g, '');
  return `kintone-archive-${safeName || `app${appId}`}-${stamp}${ARCHIVE_RECOMMENDED_EXTENSION}`;
};

const getSourceSystemId = (): string => {
  try {
    return location.hostname || 'kintone';
  } catch {
    return 'kintone';
  }
};

export const runDiscoveryAtom = atom(null, async (get, set) => {
  const ctx = get(desktopContextAtom);
  if (!ctx) return;

  abortActiveOperation();
  const controller = new AbortController();
  activeAbortController = controller;

  set(discoveryStatusAtom, 'loading');
  set(discoveryErrorAtom, null);
  set(discoveryProgressAtom, null);

  try {
    const graph = await discoverRelationGraph({
      sourceSystemId: getSourceSystemId(),
      rootAppId: ctx.appId,
      guestSpaceId: GUEST_SPACE_ID ?? null,
      maxDepth: get(maxDepthInputAtom),
      maxApps: get(maxAppsInputAtom),
      signal: controller.signal,
      inspectApp: inspectKintoneApp,
      onProgress: (info) => set(discoveryProgressAtom, info),
    });

    set(discoveredGraphAtom, graph);
    // 初期選択は計画書 5.3 に従い「起点のみ」
    set(selectedAppIdsAtom, computeSelectionByPreset(graph, 'root-only'));
    set(discoveryStatusAtom, 'ready');
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      set(discoveryStatusAtom, 'idle');
      return;
    }
    set(discoveryErrorAtom, error instanceof Error ? error.message : String(error));
    set(discoveryStatusAtom, 'error');
  } finally {
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
  }
});

export const openWizardAtom = atom(null, async (get, set) => {
  if (get(exportRunningAtom) || get(exportStartingAtom)) return;
  const ctx = get(desktopContextAtom);
  if (!ctx) return;

  set(modalOpenAtom, true);
  set(wizardStepAtom, 'select');
  set(exportErrorAtom, null);
  set(exportResultAtom, null);
  set(exportProgressAtom, null);
  set(rootScopeModeAtom, 'all');
  set(rootFilteredCountAtom, null);
  set(maxDepthInputAtom, ctx.condition.defaultMaxDepth);
  set(maxAppsInputAtom, ctx.condition.defaultMaxApps);
  set(includeAttachmentsAtom, ctx.condition.defaultIncludeAttachments);

  await set(runDiscoveryAtom);
});

export const closeWizardAtom = atom(null, (get, set) => {
  if (get(exportRunningAtom) || get(exportStartingAtom)) {
    return;
  }
  abortActiveOperation();
  set(modalOpenAtom, false);
});

export const applySelectionPresetAtom = atom(null, (get, set, preset: SelectionPreset) => {
  const graph = get(discoveredGraphAtom);
  if (!graph) return;
  set(selectedAppIdsAtom, computeSelectionByPreset(graph, preset));
});

export const toggleSelectedAppAtom = atom(null, (get, set, appId: string) => {
  const graph = get(discoveredGraphAtom);
  if (!graph || appId === graph.rootAppId) return;
  const next = new Set(get(selectedAppIdsAtom));
  if (next.has(appId)) {
    next.delete(appId);
  } else {
    next.add(appId);
  }
  set(selectedAppIdsAtom, next);
});

export const changeRootScopeModeAtom = atom(null, async (get, set, mode: RootScopeMode) => {
  const ctx = get(desktopContextAtom);
  set(rootScopeModeAtom, mode);
  if (mode !== 'current-query' || !ctx?.queryCondition) {
    return;
  }
  if (get(rootFilteredCountAtom) !== null) {
    return;
  }
  set(rootFilteredCountLoadingAtom, true);
  try {
    const count = await fetchExpectedRecordCount({
      appId: ctx.appId,
      queryCondition: ctx.queryCondition,
      guestSpaceId: GUEST_SPACE_ID ?? null,
    });
    set(rootFilteredCountAtom, count);
  } catch {
    set(rootFilteredCountAtom, null);
  } finally {
    set(rootFilteredCountLoadingAtom, false);
  }
});

export const startExportAtom = atom(null, async (get, set) => {
  if (get(exportRunningAtom) || get(exportStartingAtom)) return;
  const ctx = get(desktopContextAtom);
  const graph = get(discoveredGraphAtom);
  const plan = get(archivePlanAtom);
  if (!ctx || !graph || !plan || plan.selectedNodes.length === 0) return;

  const rootNode = plan.selectedNodes.find((n) => n.isRoot) ?? plan.selectedNodes[0];
  if (!rootNode) return;
  const suggestedName = buildSuggestedZipName(rootNode.appName, rootNode.sourceAppId);

  set(exportStartingAtom, true);

  // File System Access API の user gesture 要件を満たすため、クリック直後に保存先を開く
  let saveTarget: ArchiveSaveTarget | null = null;
  try {
    saveTarget = await openArchiveSaveTarget(suggestedName);
  } catch (error) {
    set(exportErrorAtom, error instanceof Error ? error.message : String(error));
    set(exportStartingAtom, false);
    return;
  }
  if (!saveTarget) {
    // ユーザーが保存ダイアログをキャンセルした
    set(exportStartingAtom, false);
    return;
  }

  abortActiveOperation();
  const controller = new AbortController();
  activeAbortController = controller;

  set(exportRunningAtom, true);
  set(exportStartingAtom, false);
  set(exportErrorAtom, null);
  set(exportResultAtom, null);
  set(exportProgressAtom, null);
  set(wizardStepAtom, 'progress');

  const rootScopeMode = get(rootScopeModeAtom);
  const includeAttachments = get(includeAttachmentsAtom);
  const rootFilteredCount = get(rootFilteredCountAtom);
  const loginUser = kintone.getLoginUser();
  const globalWarnings: string[] = [];

  if (graph.truncatedByDepth) {
    globalWarnings.push(
      `関連アプリの探索が最大深度（${graph.appliedMaxDepth}）に達したため、さらに先の関連アプリは未探索です。`
    );
  }
  if (graph.truncatedByLimit) {
    globalWarnings.push(
      `関連アプリの探索が上限数（${graph.appliedMaxApps}件）に達したため、一部の関連アプリは未探索です。`
    );
  }

  try {
    const archiveCollections: ArchiveCollectionInput[] = plan.selectedNodes.map((node) => {
      const archiveCollectionId = plan.archiveCollectionIdBySourceId.get(node.sourceAppId)!;
      const queryCondition =
        node.isRoot && rootScopeMode === 'current-query' ? ctx.queryCondition : null;
      const expectedRecordCount =
        node.isRoot && rootScopeMode === 'current-query'
          ? rootFilteredCount
          : node.expectedRecordCount;

      const artifacts: Record<string, ArchiveCollectionArtifactInput> = {};
      if (node.appSettings !== undefined) {
        artifacts.appSettings = { fileName: 'app-settings.json', data: node.appSettings };
      }
      if (node.actions !== undefined) {
        artifacts.actions = { fileName: 'actions.json', data: node.actions };
      }

      const layout =
        node.layout !== undefined
          ? convertKintoneLayoutToNormalized(
              archiveCollectionId,
              node.layout,
              node.normalizedFields,
              { sourceSchema: node.sourceSchema }
            )
          : undefined;
      const views =
        node.views !== undefined
          ? convertKintoneViewsToNormalized(archiveCollectionId, node.views, node.normalizedFields)
          : undefined;

      const sourceQuery =
        queryCondition && queryCondition.trim().length > 0
          ? { dialect: 'kintone', expression: queryCondition.trim() }
          : null;

      return {
        archiveCollectionId,
        sourceSystemId: graph.sourceSystemId,
        sourceCollectionId: node.sourceAppId,
        namespace: node.guestSpaceId,
        name: node.appName,
        isRoot: node.isRoot,
        accessScope: node.isAppAdmin ? 'full' : 'scoped',
        sourceQuery,
        includeAttachments,
        schemaRevision: node.schemaRevision,
        expectedRecordCount,
        normalizedSchema: {
          formatVersion: ARCHIVE_FORMAT_VERSION,
          archiveCollectionId,
          sourceSystem: 'kintone',
          sourceSystemId: graph.sourceSystemId,
          sourceCollectionId: node.sourceAppId,
          namespace: node.guestSpaceId,
          name: node.appName,
          ...(node.description ? { description: node.description } : {}),
          revision: node.schemaRevision,
          ...(node.displayKeyFieldCode ? { displayKeyFieldCode: node.displayKeyFieldCode } : {}),
          fields: node.normalizedFields,
        },
        sourceSchema: node.sourceSchema ?? {},
        ...(layout ? { layout } : {}),
        ...(views ? { views } : {}),
        ...(Object.keys(artifacts).length > 0 ? { artifacts } : {}),
        warnings: node.warnings,
        fetchRecords: async (onProgress) => {
          const rawRecords = await fetchAllRecordsWithCursorManaged({
            appId: node.sourceAppId,
            queryCondition,
            guestSpaceId: node.guestSpaceId,
            signal: controller.signal,
            onProgress: (fetched) => onProgress(fetched),
          });
          return rawRecords.map((raw, index) => convertKintoneRecordToCanonical(raw, index));
        },
        downloadAttachment: (ref) => {
          if (!ref.sourceFileId) {
            return Promise.reject(
              new Error(`添付ファイル（${ref.originalName}）の fileKey が存在しません`)
            );
          }
          return downloadKintoneAttachment({
            fileKey: ref.sourceFileId,
            guestSpaceId: node.guestSpaceId,
            signal: controller.signal,
          });
        },
      };
    });

    const { entries, getResult } = createArchiveEntriesGenerator({
      archiveId: `arc_${nanoid(12)}`,
      generator: { name: ARCHIVE_GENERATOR_NAME, version: pkg.version },
      source: {
        system: 'kintone',
        sourceSystemId: graph.sourceSystemId,
        origin: location.origin,
        namespace: GUEST_SPACE_ID ?? null,
        executedBy: {
          id: loginUser?.id || loginUser?.code || 'unknown',
          ...(loginUser?.code ? { code: loginUser.code } : {}),
          ...(loginUser?.email ? { email: loginUser.email } : {}),
          name: loginUser?.name || loginUser?.code || 'Unknown User',
        },
      },
      rootArchiveCollectionId: plan.archiveCollectionIdBySourceId.get(graph.rootAppId) ?? null,
      collections: archiveCollections,
      relations: plan.relations,
      excludedCollections: plan.excludedCollections,
      globalWarnings,
      ...(loginUser?.timezone ? { timezone: loginUser.timezone } : {}),
      attachmentConcurrency: DEFAULT_ATTACHMENT_CONCURRENCY,
      signal: controller.signal,
      onProgress: (progress) => set(exportProgressAtom, progress),
    });

    await pipeZipToTarget(entries, saveTarget, controller.signal);

    const built = getResult();
    if (!built) {
      throw new Error('アーカイブの生成結果を取得できませんでした。');
    }

    set(exportResultAtom, {
      ...built,
      fileName: saveTarget.fileName,
      saveMode: saveTarget.mode,
    });
    set(wizardStepAtom, 'done');
  } catch (error) {
    await saveTarget.abort();
    if (error instanceof DOMException && error.name === 'AbortError') {
      set(exportErrorAtom, 'アーカイブ作成が中止されました。未完了のファイルは破棄されました。');
    } else {
      set(
        exportErrorAtom,
        error instanceof Error
          ? error.message
          : 'アーカイブ作成中に予期しないエラーが発生しました。'
      );
    }
    set(wizardStepAtom, 'confirm');
  } finally {
    set(exportRunningAtom, false);
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
  }
});
