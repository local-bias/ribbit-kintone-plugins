import {
  getAllRecordsWithId,
  getApp,
  getFormFields,
  getQueryCondition,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import {
  getSourceFieldCodes,
  getTargetFieldCodes,
  isPluginConditionMet,
  restorePluginConfig,
} from '@/lib/plugin';
import {
  type DiscrepancyStatus,
  isDiscrepancyStatus,
  type ReconciliationResult,
  type ReconciliationRow,
  reconcileRecords,
  type ToleranceOverride,
  type ToleranceOverrides,
} from '@/lib/reconciliation-engine';
import type { PluginCondition } from '@/schema/plugin-config';

export type StatusFilter = 'discrepancies' | 'all' | DiscrepancyStatus;
export type SortOrder = 'diff_desc' | 'status_priority' | 'key_asc' | 'key_desc';

export const pluginConditionsAtom = atom<PluginCondition[]>(() => {
  const { config } = restorePluginConfig();
  return config.conditions;
});

export const currentConditionAtom = atom<PluginCondition | null>(null);
export const currentAppIdAtom = atom<number | null>(null);
export const sourceAppNameAtom = atom<string>('');
export const targetAppNameAtom = atom<string>('');
export const sourceQueryConditionAtom = atom<string | undefined>(undefined);

export const sourceRecordsAtom = atom<kintoneAPI.RecordData[]>([]);
export const targetRecordsAtom = atom<kintoneAPI.RecordData[]>([]);
export const sourceFormFieldsAtom = atom<kintoneAPI.FieldProperty[]>([]);
export const targetFormFieldsAtom = atom<kintoneAPI.FieldProperty[]>([]);

export const isLoadingAtom = atom<boolean>(true);
export const loadingProgressAtom = atom<{ sourceCount: number; targetCount: number }>({
  sourceCount: 0,
  targetCount: 0,
});
export const loadErrorAtom = atom<string | null>(null);
export const executedAtAtom = atom<string>(new Date().toISOString());

export const toleranceOverridesAtom = atom<ToleranceOverrides>({});
const rawStatusFilterAtom = atom<StatusFilter>('discrepancies');
const rawSearchQueryAtom = atom<string>('');
const rawSortOrderAtom = atom<SortOrder>('diff_desc');
export const currentPageAtom = atom<number>(1);

export const statusFilterAtom = atom(
  (get) => get(rawStatusFilterAtom),
  (_get, set, next: StatusFilter) => {
    set(rawStatusFilterAtom, next);
    set(currentPageAtom, 1);
  }
);

export const searchQueryAtom = atom(
  (get) => get(rawSearchQueryAtom),
  (_get, set, next: string) => {
    set(rawSearchQueryAtom, next);
    set(currentPageAtom, 1);
  }
);

export const sortOrderAtom = atom(
  (get) => get(rawSortOrderAtom),
  (_get, set, next: SortOrder) => {
    set(rawSortOrderAtom, next);
    set(currentPageAtom, 1);
  }
);

export const selectedRowIdAtom = atom<string | null>(null);
export const showTolerancePanelAtom = atom<boolean>(false);
export const writebackDialogOpenAtom = atom<boolean>(false);

export const hasToleranceOverridesAtom = atom<boolean>(
  (get) => Object.keys(get(toleranceOverridesAtom)).length > 0
);

export const setFieldToleranceOverrideAtom = atom(
  null,
  (get, set, params: { fieldId: string; patch: ToleranceOverride }) => {
    const prev = get(toleranceOverridesAtom);
    set(toleranceOverridesAtom, {
      ...prev,
      [params.fieldId]: {
        ...prev[params.fieldId],
        ...params.patch,
      },
    });
    set(currentPageAtom, 1);
  }
);

export const resetToleranceOverridesAtom = atom(null, (_get, set) => {
  set(toleranceOverridesAtom, {});
  set(currentPageAtom, 1);
});

export const resetDashboardDataAtom = atom(null, (_get, set) => {
  set(sourceRecordsAtom, []);
  set(targetRecordsAtom, []);
  set(sourceFormFieldsAtom, []);
  set(targetFormFieldsAtom, []);
  set(sourceAppNameAtom, '');
  set(targetAppNameAtom, '');
  set(sourceQueryConditionAtom, undefined);
  set(selectedRowIdAtom, null);
  set(writebackDialogOpenAtom, false);
  set(currentPageAtom, 1);
});

export const sourceFieldLabelsAtom = atom<Record<string, string>>((get) => {
  const fields = get(sourceFormFieldsAtom);
  return Object.fromEntries(fields.map((f) => [f.code, f.label || f.code]));
});

export const targetFieldLabelsAtom = atom<Record<string, string>>((get) => {
  const fields = get(targetFormFieldsAtom);
  return Object.fromEntries(fields.map((f) => [f.code, f.label || f.code]));
});

export const sourceLabelAtom = atom<string>((get) => {
  const condition = get(currentConditionAtom);
  return condition?.sourceLabel || get(sourceAppNameAtom) || t('desktop.defaultSourceLabel');
});

export const targetLabelAtom = atom<string>((get) => {
  const condition = get(currentConditionAtom);
  return condition?.targetLabel || get(targetAppNameAtom) || t('desktop.defaultTargetLabel');
});

/**
 * 照合結果の派生 Atom。許容誤差の一時調整に即座にリアクティブ再計算する。
 */
export const reconciliationResultAtom = atom<ReconciliationResult | null>((get) => {
  const condition = get(currentConditionAtom);
  if (!condition || !isPluginConditionMet(condition) || get(loadErrorAtom)) {
    return null;
  }
  const sourceRecords = get(sourceRecordsAtom);
  const targetRecords = get(targetRecordsAtom);
  const sourceFieldLabels = get(sourceFieldLabelsAtom);
  const targetFieldLabels = get(targetFieldLabelsAtom);
  const toleranceOverrides = get(toleranceOverridesAtom);
  const executedAt = get(executedAtAtom);

  return reconcileRecords({
    condition,
    sourceRecords,
    targetRecords,
    sourceFieldLabels,
    targetFieldLabels,
    toleranceOverrides,
    executedAt,
  });
});

const STATUS_PRIORITY: Record<DiscrepancyStatus, number> = {
  value_mismatch: 0,
  source_only: 1,
  target_only: 2,
  duplicate_key: 3,
  within_tolerance: 4,
  matched: 5,
};

const getRowSortKey = (row: ReconciliationRow): string =>
  row.displayKeys.map((k) => k.value).join(' / ');

/**
 * フィルタ・検索・ソート適用後の表示行一覧
 */
export const filteredRowsAtom = atom<ReconciliationRow[]>((get) => {
  const result = get(reconciliationResultAtom);
  if (!result) {
    return [];
  }
  const filter = get(statusFilterAtom);
  const query = get(searchQueryAtom).trim().toLowerCase();
  const sortOrder = get(sortOrderAtom);

  let rows = result.rows;

  if (filter === 'discrepancies') {
    rows = rows.filter((row) => isDiscrepancyStatus(row.status));
  } else if (filter !== 'all') {
    rows = rows.filter((row) => row.status === filter);
  }

  if (query) {
    rows = rows.filter((row) => {
      if (row.displayKeys.some((k) => k.value.toLowerCase().includes(query))) {
        return true;
      }
      if (
        row.fieldDiffs.some(
          (d) =>
            d.sourceRaw.toLowerCase().includes(query) || d.targetRaw.toLowerCase().includes(query)
        )
      ) {
        return true;
      }
      if (
        row.sourceRecords.some((r) =>
          Object.values(r.displayValues).some((v) => v.toLowerCase().includes(query))
        )
      ) {
        return true;
      }
      if (
        row.targetRecords.some((r) =>
          Object.values(r.displayValues).some((v) => v.toLowerCase().includes(query))
        )
      ) {
        return true;
      }
      return false;
    });
  }

  const sorted = [...rows];
  sorted.sort((a, b) => {
    if (sortOrder === 'diff_desc') {
      if (b.maxAbsNumericDiff !== a.maxAbsNumericDiff) {
        return b.maxAbsNumericDiff - a.maxAbsNumericDiff;
      }
      const pDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      return getRowSortKey(a).localeCompare(getRowSortKey(b), 'ja');
    }
    if (sortOrder === 'status_priority') {
      const pDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      if (b.maxAbsNumericDiff !== a.maxAbsNumericDiff) {
        return b.maxAbsNumericDiff - a.maxAbsNumericDiff;
      }
      return getRowSortKey(a).localeCompare(getRowSortKey(b), 'ja');
    }
    if (sortOrder === 'key_asc') {
      return getRowSortKey(a).localeCompare(getRowSortKey(b), 'ja');
    }
    return getRowSortKey(b).localeCompare(getRowSortKey(a), 'ja');
  });

  return sorted;
});

export const selectedRowAtom = atom<ReconciliationRow | null>((get) => {
  const rowId = get(selectedRowIdAtom);
  if (!rowId) return null;
  const result = get(reconciliationResultAtom);
  return result?.rows.find((r) => r.rowId === rowId) ?? null;
});

/** 実行リクエストの世代管理（競合防止） */
let fetchGeneration = 0;

/**
 * 自アプリ・照合先アプリのデータを並列取得して照合状態を更新するアクション Atom。
 */
export const loadReconciliationDataAtom = atom(null, async (get, set) => {
  const condition = get(currentConditionAtom);
  const appId = get(currentAppIdAtom);
  if (!condition || !appId) {
    return;
  }

  if (!isPluginConditionMet(condition)) {
    set(resetDashboardDataAtom);
    set(isLoadingAtom, false);
    set(
      loadErrorAtom,
      'プラグイン設定が不完全です。アプリ設定のプラグイン画面から、照合先アプリと照合キーを設定してください。'
    );
    return;
  }

  const generation = ++fetchGeneration;
  set(resetDashboardDataAtom);
  set(isLoadingAtom, true);
  set(loadErrorAtom, null);
  set(loadingProgressAtom, { sourceCount: 0, targetCount: 0 });

  try {
    const sourceCondition = getQueryCondition() ?? undefined;
    set(sourceQueryConditionAtom, sourceCondition);

    const sourceFields = getSourceFieldCodes(condition);
    const targetFields = getTargetFieldCodes(condition);
    const targetCondition = condition.targetQuery.trim() || undefined;

    const [sourceRecs, targetRecs, sourceFormRes, targetFormRes, sourceAppInfo, targetAppInfo] =
      await Promise.all([
        getAllRecordsWithId({
          app: appId,
          condition: sourceCondition,
          fields: sourceFields,
          guestSpaceId: GUEST_SPACE_ID,
          debug: false,
          onStep: ({ records }) => {
            if (generation === fetchGeneration) {
              set(loadingProgressAtom, (prev) => ({ ...prev, sourceCount: records.length }));
            }
          },
        }),
        getAllRecordsWithId({
          app: condition.targetAppId,
          condition: targetCondition,
          fields: targetFields,
          guestSpaceId: GUEST_SPACE_ID,
          debug: false,
          onStep: ({ records }) => {
            if (generation === fetchGeneration) {
              set(loadingProgressAtom, (prev) => ({ ...prev, targetCount: records.length }));
            }
          },
        }),
        getFormFields({ app: appId, guestSpaceId: GUEST_SPACE_ID, debug: false }),
        getFormFields({ app: condition.targetAppId, guestSpaceId: GUEST_SPACE_ID, debug: false }),
        getApp({ id: appId, guestSpaceId: GUEST_SPACE_ID, debug: false }).catch(() => null),
        getApp({ id: condition.targetAppId, guestSpaceId: GUEST_SPACE_ID, debug: false }).catch(
          () => null
        ),
      ]);

    if (generation !== fetchGeneration) {
      return;
    }

    set(sourceRecordsAtom, sourceRecs);
    set(targetRecordsAtom, targetRecs);
    set(
      sourceFormFieldsAtom,
      Object.values(sourceFormRes.properties) as kintoneAPI.FieldProperty[]
    );
    set(
      targetFormFieldsAtom,
      Object.values(targetFormRes.properties) as kintoneAPI.FieldProperty[]
    );
    set(sourceAppNameAtom, sourceAppInfo?.name ?? '');
    set(targetAppNameAtom, targetAppInfo?.name ?? '');
    set(executedAtAtom, new Date().toISOString());
  } catch (error) {
    if (generation !== fetchGeneration) {
      return;
    }
    const message =
      error instanceof Error
        ? error.message
        : 'データの取得に失敗しました。アプリの閲覧権限や絞り込みクエリを確認してください。';
    set(loadErrorAtom, message);
  } finally {
    if (generation === fetchGeneration) {
      set(isLoadingAtom, false);
    }
  }
});
