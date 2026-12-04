import {
  addRecord,
  getFormFields,
  type kintoneAPI,
  updateAllRecords,
} from '@konomi-app/kintone-utilities';
import type { PluginCondition } from '@/schema/plugin-config';
import { GUEST_SPACE_ID } from './global';
import {
  type DiscrepancyStatus,
  isDiscrepancyStatus,
  type ReconciliationResult,
  type ReconciliationRow,
} from './reconciliation-engine';

const MAX_SUMMARY_TEXT_LENGTH = 58_000;

/**
 * フィールド型に合わせて日時文字列を整形する。
 */
export const formatDateValueForField = (isoString: string, fieldType?: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  if (fieldType === 'DATETIME') {
    return date.toISOString();
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  if (fieldType === 'DATE') {
    return `${yyyy}-${mm}-${dd}`;
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
};

const STATUS_LABEL_SHORT: Record<DiscrepancyStatus, string> = {
  matched: '一致',
  within_tolerance: '許容誤差内',
  value_mismatch: '値不一致',
  source_only: '照合元のみ',
  target_only: '照合先のみ',
  duplicate_key: 'キー重複',
};

/**
 * 照合履歴レコードに書き込む差異サマリーテキストを生成する。
 */
export const buildHistorySummaryText = (
  result: ReconciliationResult,
  sourceLabel: string,
  targetLabel: string,
  hasTemporaryToleranceOverride = false
): string => {
  const lines: string[] = [
    `【照合サマリー】実行日時: ${formatDateValueForField(result.executedAt)}`,
    `照合キー総数: ${result.totalKeys}件（一致率 ${result.matchRate}%）`,
    `・完全一致: ${result.counts.matched}件 / 許容誤差内: ${result.counts.withinTolerance}件`,
    `・不一致合計: ${result.counts.discrepancyTotal}件（値不一致: ${result.counts.valueMismatch} / ${sourceLabel}のみ: ${result.counts.sourceOnly} / ${targetLabel}のみ: ${result.counts.targetOnly}${result.counts.duplicateKey > 0 ? ` / キー重複: ${result.counts.duplicateKey}` : ''}）`,
  ];

  const firstRowWithDiffs = result.rows.find((r) => r.fieldDiffs.length > 0);
  if (firstRowWithDiffs) {
    const tolSummary = firstRowWithDiffs.fieldDiffs
      .map((d) => `${d.label}: ${d.toleranceSummary}`)
      .join(' / ');
    lines.push(
      `・適用許容誤差${hasTemporaryToleranceOverride ? '（※画面で一時調整あり）' : ''}: ${tolSummary}`
    );
  } else if (hasTemporaryToleranceOverride) {
    lines.push('・※画面で許容誤差の一時調整を適用して照合');
  }

  const numericSummaries = result.fieldSummaries.filter((s) => s.compareType === 'number');
  if (numericSummaries.length > 0) {
    lines.push('');
    lines.push('【数値比較サマリー】');
    for (const s of numericSummaries) {
      const src = s.sourceTotal !== null ? s.sourceTotal.toLocaleString() : '-';
      const tgt = s.targetTotal !== null ? s.targetTotal.toLocaleString() : '-';
      const net =
        s.netDiffTotal !== null
          ? `${s.netDiffTotal > 0 ? '+' : ''}${s.netDiffTotal.toLocaleString()}`
          : '-';
      lines.push(
        `・${s.label}: ${sourceLabel} ${src} / ${targetLabel} ${tgt} / 純差異 ${net}（不一致 ${s.mismatchCount}件）`
      );
    }
  }

  const discrepancies = result.rows.filter((r) => isDiscrepancyStatus(r.status));
  if (discrepancies.length > 0) {
    lines.push('');
    lines.push(`【不一致明細（${discrepancies.length}件）】`);
    let currentLen = lines.join('\n').length;
    let shown = 0;

    for (const row of discrepancies) {
      const keyStr = row.hasEmptyKey
        ? '(キー未入力)'
        : row.displayKeys.map((k) => `${k.label}=${k.value}`).join(' / ');
      const diffParts = row.fieldDiffs
        .filter((d) => d.status === 'mismatch' || d.status === 'missing')
        .map((d) => {
          if (d.compareType === 'number' && d.diffNumber !== null) {
            const sign = d.diffNumber > 0 ? '+' : '';
            return `${d.label}: ${d.sourceRaw || '-'} vs ${d.targetRaw || '-'} (差 ${sign}${d.diffNumber.toLocaleString()})`;
          }
          if (d.compareType === 'date' && d.diffDays !== null) {
            const sign = d.diffDays > 0 ? '+' : '';
            return `${d.label}: ${d.sourceRaw || '-'} vs ${d.targetRaw || '-'} (${sign}${d.diffDays}日)`;
          }
          return `${d.label}: ${d.sourceRaw || '-'} vs ${d.targetRaw || '-'}`;
        });
      const detailLine = `[${STATUS_LABEL_SHORT[row.status]}] ${keyStr}${diffParts.length > 0 ? ` | ${diffParts.join(', ')}` : ''}`;

      if (currentLen + detailLine.length + 120 > MAX_SUMMARY_TEXT_LENGTH) {
        const remaining = discrepancies.length - shown;
        lines.push(`... 他 ${remaining} 件（文字数上限のため省略）`);
        break;
      }
      lines.push(detailLine);
      currentLen += detailLine.length + 1;
      shown += 1;
    }
  }

  return lines.join('\n');
};

export interface SaveHistoryOutput {
  appId: string;
  recordId: string;
}

/**
 * 照合結果を履歴アプリに 1 レコードとして保存する。
 */
export const saveReconciliationHistory = async (params: {
  condition: PluginCondition;
  result: ReconciliationResult;
  sourceLabel: string;
  targetLabel: string;
  hasTemporaryToleranceOverride?: boolean;
}): Promise<SaveHistoryOutput> => {
  const {
    condition,
    result,
    sourceLabel,
    targetLabel,
    hasTemporaryToleranceOverride = false,
  } = params;
  const { historySave } = condition;
  if (!historySave.enabled || !historySave.appId) {
    throw new Error('照合履歴アプリが設定されていません。');
  }

  let fieldTypes: Record<string, string> = {};
  try {
    const { properties } = await getFormFields({
      app: historySave.appId,
      guestSpaceId: GUEST_SPACE_ID,
      debug: false,
    });
    fieldTypes = Object.fromEntries(
      Object.entries(properties).map(([code, prop]) => [code, prop.type])
    );
  } catch {
    // フォーム定義の取得に失敗してもレコード追加自体は試行する
  }

  const record: Record<string, { value: string }> = {};

  const setField = (code: string, value: string | number | null) => {
    if (!code || value === null || value === undefined) return;
    record[code] = { value: String(value) };
  };

  if (historySave.executedAtFieldCode) {
    setField(
      historySave.executedAtFieldCode,
      formatDateValueForField(result.executedAt, fieldTypes[historySave.executedAtFieldCode])
    );
  }
  setField(historySave.conditionNameFieldCode, condition.name || `${sourceLabel} ⇄ ${targetLabel}`);
  setField(historySave.totalCountFieldCode, result.totalKeys);
  setField(historySave.matchedCountFieldCode, result.counts.matched);
  setField(historySave.withinToleranceCountFieldCode, result.counts.withinTolerance);
  setField(historySave.mismatchCountFieldCode, result.counts.discrepancyTotal);
  setField(historySave.valueMismatchCountFieldCode, result.counts.valueMismatch);
  setField(historySave.sourceOnlyCountFieldCode, result.counts.sourceOnly);
  setField(historySave.targetOnlyCountFieldCode, result.counts.targetOnly);

  const primaryNumericSummary = result.fieldSummaries.find((s) => s.compareType === 'number');
  if (historySave.totalDiffAmountFieldCode && primaryNumericSummary?.netDiffTotal != null) {
    setField(historySave.totalDiffAmountFieldCode, primaryNumericSummary.netDiffTotal);
  }

  if (historySave.summaryTextFieldCode) {
    setField(
      historySave.summaryTextFieldCode,
      buildHistorySummaryText(result, sourceLabel, targetLabel, hasTemporaryToleranceOverride)
    );
  }

  const { id } = await addRecord({
    app: historySave.appId,
    record,
    guestSpaceId: GUEST_SPACE_ID,
    debug: false,
  });

  return { appId: historySave.appId, recordId: String(id) };
};

export type WritebackScope = 'all' | 'discrepancies_only';

export const getWritebackStatusLabel = (
  status: DiscrepancyStatus,
  writeback: PluginCondition['writeback']
): string | null => {
  switch (status) {
    case 'matched':
      return writeback.labelMatched;
    case 'within_tolerance':
      return writeback.labelWithinTolerance;
    case 'value_mismatch':
      return writeback.labelMismatch;
    case 'source_only':
      return writeback.labelSourceOnly;
    case 'duplicate_key':
      return writeback.labelDuplicate;
    case 'target_only':
      return null;
  }
};

export interface WritebackCandidate {
  id: string;
  record: Record<string, { value: string }>;
}

/**
 * 自アプリへの一括書き戻しペイロードを構築する。
 */
export const buildWritebackPayloads = (params: {
  condition: PluginCondition;
  rows: ReconciliationRow[];
  executedAt: string;
  scope: WritebackScope;
  sourceFormFields: kintoneAPI.FieldProperty[];
}): WritebackCandidate[] => {
  const { condition, rows, executedAt, scope, sourceFormFields } = params;
  const { writeback } = condition;
  if (!writeback.enabled) {
    return [];
  }

  const reconciledAtFieldType = sourceFormFields.find(
    (f) => f.code === writeback.reconciledAtFieldCode
  )?.type;
  const formattedReconciledAt = writeback.reconciledAtFieldCode
    ? formatDateValueForField(executedAt, reconciledAtFieldType)
    : '';

  const payloads: WritebackCandidate[] = [];
  const seenIds = new Set<string>();

  for (const row of rows) {
    if (row.sourceRecords.length === 0) continue;
    if (scope === 'discrepancies_only' && !isDiscrepancyStatus(row.status)) {
      continue;
    }

    const statusLabel = getWritebackStatusLabel(row.status, writeback);
    if (statusLabel === null) continue;

    for (const ref of row.sourceRecords) {
      if (!ref.id || seenIds.has(ref.id)) continue;
      seenIds.add(ref.id);

      const record: Record<string, { value: string }> = {};
      if (writeback.statusFieldCode) {
        record[writeback.statusFieldCode] = { value: statusLabel };
      }
      if (writeback.diffFieldCode && row.primaryNumericDiff !== null) {
        record[writeback.diffFieldCode] = { value: String(row.primaryNumericDiff) };
      }
      if (writeback.reconciledAtFieldCode && formattedReconciledAt) {
        record[writeback.reconciledAtFieldCode] = { value: formattedReconciledAt };
      }

      if (Object.keys(record).length > 0) {
        payloads.push({ id: ref.id, record });
      }
    }
  }

  return payloads;
};

/**
 * 自アプリのレコードへ照合ステータス・差異値・照合日時を一括書き戻す。
 */
export const writebackReconciliationResults = async (params: {
  appId: number;
  condition: PluginCondition;
  rows: ReconciliationRow[];
  executedAt: string;
  scope: WritebackScope;
  sourceFormFields: kintoneAPI.FieldProperty[];
  onProgress?: (progress: { total: number; done: number }) => void;
}): Promise<{ updatedCount: number }> => {
  const payloads = buildWritebackPayloads(params);
  if (payloads.length === 0) {
    return { updatedCount: 0 };
  }

  await updateAllRecords({
    app: params.appId,
    records: payloads,
    guestSpaceId: GUEST_SPACE_ID,
    debug: false,
    onProgress: params.onProgress,
  });

  return { updatedCount: payloads.length };
};

/**
 * kintone レコード詳細 URL を生成する（ゲストスペース対応）。
 */
export const buildRecordUrl = (appId: string | number, recordId: string): string => {
  const prefix = GUEST_SPACE_ID ? `/k/guest/${GUEST_SPACE_ID}` : '/k';
  return `${prefix}/${encodeURIComponent(String(appId))}/show#record=${encodeURIComponent(recordId)}`;
};
