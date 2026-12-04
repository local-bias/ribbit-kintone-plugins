import {
  getFieldValueAsString,
  type kintoneAPI,
  type UpdateAllRecordsParams,
} from '@konomi-app/kintone-utilities';
import { DateTime } from 'luxon';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/schema/plugin-config';

export type SubtableRow = {
  id?: string | null;
  value: Record<string, kintoneAPI.field.InSubtable>;
};

export type TargetLocation =
  | { kind: 'top-level'; field: kintoneAPI.Field }
  | { kind: 'subtable'; subtableCode: string; subtable: kintoneAPI.field.Subtable }
  | { kind: 'not-found' };

export type ComputeFieldValueResult = { ok: true; value: string } | { ok: false; reason: string };

/**
 * 現在のコンテキスト（サブテーブル行優先、なければレコード本体）からフィールドを取得します。
 */
export const getFieldInContext = (params: {
  record: kintoneAPI.RecordData;
  row?: SubtableRow;
  fieldCode: string;
}): kintoneAPI.Field | undefined => {
  const { record, row, fieldCode } = params;
  if (!fieldCode) {
    return undefined;
  }
  if (row && fieldCode in row.value) {
    return row.value[fieldCode];
  }
  return record[fieldCode];
};

/**
 * 設定の対象フィールドがレコード本体にあるか、サブテーブル内にあるかを解決します。
 */
export const resolveTargetLocation = (params: {
  record: kintoneAPI.RecordData;
  condition: PluginCondition;
}): TargetLocation => {
  const { record, condition } = params;
  const { targetFieldCode, targetSubtableCode } = condition;
  if (!targetFieldCode) {
    return { kind: 'not-found' };
  }

  let configuredEmptySubtable: kintoneAPI.field.Subtable | null = null;
  if (targetSubtableCode) {
    const subtableField = record[targetSubtableCode];
    if (subtableField?.type === 'SUBTABLE') {
      if (subtableField.value.some((row) => targetFieldCode in row.value)) {
        return { kind: 'subtable', subtableCode: targetSubtableCode, subtable: subtableField };
      }
      if (subtableField.value.length === 0) {
        configuredEmptySubtable = subtableField;
      }
    }
  }

  const topLevelField = record[targetFieldCode];
  if (topLevelField && topLevelField.type !== 'SUBTABLE') {
    return { kind: 'top-level', field: topLevelField };
  }

  // 設定後にフィールドがサブテーブル内へ移動した場合や旧設定向けのフォールバック探索
  for (const [code, field] of Object.entries(record)) {
    if (field.type === 'SUBTABLE') {
      const hasTarget = field.value.some((row) => targetFieldCode in row.value);
      if (hasTarget) {
        return { kind: 'subtable', subtableCode: code, subtable: field };
      }
    }
  }

  if (configuredEmptySubtable) {
    return {
      kind: 'subtable',
      subtableCode: targetSubtableCode,
      subtable: configuredEmptySubtable,
    };
  }

  return { kind: 'not-found' };
};

export const validateRecord = (params: {
  record: kintoneAPI.RecordData;
  row?: SubtableRow;
  condition: PluginCondition;
}): { valid: true } | { valid: false; errorMessage: string } => {
  const { record, row, condition } = params;

  const targetField = row
    ? row.value[condition.targetFieldCode]
    : record[condition.targetFieldCode];
  const basisField = getFieldInContext({
    record,
    row,
    fieldCode: condition.basisFieldCode,
  });

  if (!targetField) {
    return {
      valid: false,
      errorMessage: `${condition.targetFieldCode}: ${t('desktop.validation.error.targetFieldCode')}`,
    };
  }
  if (condition.basisType === 'field' && !basisField) {
    return {
      valid: false,
      errorMessage: `${condition.basisFieldCode}: ${t('desktop.validation.error.basisFieldCode')}`,
    };
  }

  if (targetField.type !== 'DATE' && targetField.type !== 'DATETIME') {
    return {
      valid: false,
      errorMessage: `${condition.targetFieldCode}: ${t('desktop.validation.error.targetFieldCode.invalid')}`,
    };
  }
  if (condition.basisType === 'field' && typeof basisField?.value !== 'string') {
    return {
      valid: false,
      errorMessage: `${condition.basisFieldCode}: ${t('desktop.validation.error.basisFieldCode.invalid')}`,
    };
  }
  return { valid: true };
};

export const getAdjustedDate = (params: {
  basisDate: DateTime;
  record: kintoneAPI.RecordData;
  row?: SubtableRow;
  condition: PluginCondition;
}): DateTime => {
  const { basisDate, record, row, condition } = params;
  let adjusted = basisDate;
  for (const adjustment of condition.adjustments) {
    const { target, type, basisType, basisFieldCode, staticValue } = adjustment;

    let basisValue: number | string = staticValue;
    if (basisType === 'field') {
      const basisField = getFieldInContext({ record, row, fieldCode: basisFieldCode });
      if (!basisField) {
        if (process.env.NODE_ENV === 'development') {
          console.warn(`[date/getAdjustedDate] Basis field not found; skipping.`, {
            target,
            type,
            basisFieldCode,
          });
        }
        continue;
      }
      basisValue = getFieldValueAsString(basisField);
    }

    switch (type) {
      case 'start':
        adjusted = adjusted.startOf(target);
        break;
      case 'end':
        adjusted = adjusted.endOf(target);
        break;
      case 'add':
      case 'subtract': {
        // Luxonの`plus`/`minus`は数値を要求する。文字列のままだと"Invalid unit value"となるため、
        // 数値へ変換し、変換できない場合(NaN, 空文字列など)は該当の調整処理をスキップする。
        const numericValue = typeof basisValue === 'number' ? basisValue : Number(basisValue);
        if (!Number.isFinite(numericValue)) {
          if (process.env.NODE_ENV === 'development') {
            console.warn(`[date/getAdjustedDate] Invalid numeric value for adjustment; skipping.`, {
              target,
              type,
              basisType,
              basisFieldCode,
              basisValue,
            });
          }
          break;
        }
        adjusted =
          type === 'add'
            ? adjusted.plus({ [target]: numericValue })
            : adjusted.minus({ [target]: numericValue });
        break;
      }
    }
  }
  return adjusted;
};

/**
 * 1フィールド（トップレベルまたはサブテーブル1行）の調整後の日付文字列を算出します。
 */
export const computeAdjustedFieldValue = (params: {
  record: kintoneAPI.RecordData;
  row?: SubtableRow;
  condition: PluginCondition;
  now?: DateTime;
}): ComputeFieldValueResult => {
  const { record, row, condition, now } = params;

  const validationResult = validateRecord({ record, row, condition });
  if (!validationResult.valid) {
    return { ok: false, reason: validationResult.errorMessage };
  }

  const targetField = row
    ? row.value[condition.targetFieldCode]
    : record[condition.targetFieldCode];
  if (!targetField) {
    return {
      ok: false,
      reason: `${condition.targetFieldCode}: ${t('desktop.validation.error.targetFieldCode')}`,
    };
  }
  const basisField = getFieldInContext({
    record,
    row,
    fieldCode: condition.basisFieldCode,
  });

  const basisDate =
    condition.basisType === 'currentDate'
      ? (now ?? DateTime.local())
      : DateTime.fromISO(typeof basisField?.value === 'string' ? basisField.value : '');

  if (!basisDate.isValid) {
    return {
      ok: false,
      reason: `${t('desktop.validation.error.basisFieldCode.invalid')} (${basisDate.invalidReason ?? ''})`,
    };
  }

  let adjustedDate: DateTime;
  try {
    adjustedDate = getAdjustedDate({ basisDate, record, row, condition });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: message };
  }

  if (!adjustedDate.isValid) {
    return {
      ok: false,
      reason: adjustedDate.invalidReason ?? 'Invalid adjusted date',
    };
  }

  const value =
    targetField.type === 'DATE'
      ? adjustedDate.toFormat('yyyy-MM-dd')
      : (adjustedDate.toISO() ?? '');

  return { ok: true, value };
};

/**
 * 条件に対して登録すべき kintone イベント一覧を構築します。
 */
export const buildRegisteredEvents = (condition: PluginCondition): string[] => {
  if (!condition.targetFieldCode) {
    return [];
  }

  const isSubtableTarget = Boolean(condition.targetSubtableCode);
  const events: string[] = [
    'app.record.create.show',
    'app.record.edit.show',
    'app.record.create.submit',
    'app.record.edit.submit',
  ];

  // 一覧インライン編集ではサブテーブルは編集対象外のため、トップレベルのみ登録する
  if (!isSubtableTarget) {
    events.push('app.record.index.edit.show', 'app.record.index.edit.submit');
  } else {
    // 行追加・削除イベント（新規行への編集禁止適用および初期計算）
    events.push(
      `app.record.create.change.${condition.targetSubtableCode}`,
      `app.record.edit.change.${condition.targetSubtableCode}`
    );
  }

  const monitoredFieldCodes = new Set<string>();
  if (condition.basisType === 'field' && condition.basisFieldCode) {
    monitoredFieldCodes.add(condition.basisFieldCode);
  }
  for (const adjustment of condition.adjustments) {
    if (adjustment.basisType === 'field' && adjustment.basisFieldCode) {
      monitoredFieldCodes.add(adjustment.basisFieldCode);
    }
  }

  for (const fieldCode of monitoredFieldCodes) {
    events.push(`app.record.create.change.${fieldCode}`, `app.record.edit.change.${fieldCode}`);
    if (!isSubtableTarget) {
      events.push(`app.record.index.edit.change.${fieldCode}`);
    }
  }

  return Array.from(new Set(events));
};

const isSubtableRow = (value: unknown): value is SubtableRow =>
  typeof value === 'object' &&
  value !== null &&
  'value' in value &&
  typeof (value as { value?: unknown }).value === 'object' &&
  (value as { value?: unknown }).value !== null;

const resolveTargetSubtableRows = (params: {
  subtable: kintoneAPI.field.Subtable;
  subtableCode: string;
  eventType: string;
  changes?: kintoneAPI.js.Event['changes'];
  targetFieldCode: string;
}): SubtableRow[] => {
  const { subtable, subtableCode, eventType, changes, targetFieldCode } = params;
  const isSubtableChangeEvent = eventType.endsWith(`.change.${subtableCode}`);
  const changedRow = changes?.row;

  if (isSubtableChangeEvent) {
    // 行追加時は changes.row に新規行が入る。行削除時は null になるため何もしない。
    return isSubtableRow(changedRow) ? [changedRow] : [];
  }

  if (isSubtableRow(changedRow)) {
    // サブテーブル内フィールドの変更イベントでは該当行のみ更新する
    if (
      subtable.value.includes(changedRow as kintoneAPI.field.Subtable['value'][number]) ||
      targetFieldCode in changedRow.value
    ) {
      return [changedRow];
    }
    return [];
  }

  return subtable.value;
};

/**
 * kintone の画面イベントに対して日付制御条件を適用します。
 */
export const applyConditionToEvent = (params: {
  record: kintoneAPI.RecordData;
  eventType: string;
  changes?: kintoneAPI.js.Event['changes'];
  condition: PluginCondition;
  now?: DateTime;
}): void => {
  const { record, eventType, changes, condition, now } = params;
  const location = resolveTargetLocation({ record, condition });

  if (location.kind === 'not-found') {
    console.error(
      `[${PLUGIN_NAME}] ${condition.targetFieldCode}が見つからないため、処理は実行されません`
    );
    return;
  }

  if (location.kind === 'top-level') {
    const targetField = location.field;
    if (condition.isTargetFieldDisabled) {
      (targetField as { disabled?: boolean }).disabled = true;
    }

    const result = computeAdjustedFieldValue({ record, condition, now });
    if (!result.ok) {
      console.warn(result.reason);
      return;
    }

    process.env.NODE_ENV === 'development' && console.log('adjusted', result.value);
    targetField.value = result.value;
    return;
  }

  const targetRows = resolveTargetSubtableRows({
    subtable: location.subtable,
    subtableCode: location.subtableCode,
    eventType,
    changes,
    targetFieldCode: condition.targetFieldCode,
  });

  for (const row of targetRows) {
    const targetField = row.value[condition.targetFieldCode];
    if (!targetField) {
      console.error(
        `[${PLUGIN_NAME}] ${condition.targetFieldCode}が見つからないため、処理は実行されません`
      );
      continue;
    }

    if (condition.isTargetFieldDisabled) {
      (targetField as { disabled?: boolean }).disabled = true;
    }

    const result = computeAdjustedFieldValue({ record, row, condition, now });
    if (!result.ok) {
      console.warn(result.reason);
      continue;
    }

    process.env.NODE_ENV === 'development' && console.log('adjusted', result.value);
    targetField.value = result.value;
  }
};

type SubtableUpdateRow = {
  id?: string;
  value?: Record<string, { value: string }>;
};

/**
 * 一括更新用のレコード更新ペイロードとスキップ一覧を構築します。
 */
export const buildBulkUpdatePayload = (params: {
  records: kintoneAPI.RecordData[];
  condition: PluginCondition;
  now?: DateTime;
  isProd?: boolean;
}): {
  recordsToUpdate: UpdateAllRecordsParams['records'];
  skipped: { id: string; reason: string }[];
} => {
  const { records, condition, now, isProd = process.env.NODE_ENV !== 'development' } = params;
  const recordsToUpdate: UpdateAllRecordsParams['records'] = [];
  const skipped: { id: string; reason: string }[] = [];

  for (const record of records) {
    const recordId = String(record.$id?.value ?? '');
    const location = resolveTargetLocation({ record, condition });

    if (location.kind === 'not-found') {
      const reason = `${condition.targetFieldCode}: ${t('desktop.validation.error.targetFieldCode')}`;
      if (!isProd) {
        console.warn(reason);
      }
      skipped.push({ id: recordId, reason });
      continue;
    }

    if (location.kind === 'top-level') {
      const result = computeAdjustedFieldValue({ record, condition, now });
      if (!result.ok) {
        if (!isProd) {
          console.warn(result.reason, record);
        }
        skipped.push({ id: recordId, reason: result.reason });
        continue;
      }

      recordsToUpdate.push({
        id: recordId,
        record: { [condition.targetFieldCode]: { value: result.value } },
      });
      continue;
    }

    const rows = location.subtable.value;
    if (rows.length === 0) {
      const reason = `${condition.targetFieldCode}: ${t('desktop.validation.error.targetFieldCode')}`;
      if (!isProd) {
        console.warn(reason, record);
      }
      skipped.push({ id: recordId, reason });
      continue;
    }

    // kintone REST APIではサブテーブル更新時に含めなかった既存行が削除されるため、
    // スキップ行も含めて全行の id を保持した配列を構築する。
    // 既存行で id のみを指定した場合は値が維持され、指定フィールドのみ更新すると他列は保持される。
    let updatedRowCount = 0;
    let firstErrorReason = '';
    const updatedRows: SubtableUpdateRow[] = [];

    for (const row of rows) {
      const result = computeAdjustedFieldValue({ record, row, condition, now });
      if (result.ok) {
        updatedRowCount += 1;
        updatedRows.push({
          ...(row.id ? { id: row.id } : {}),
          value: { [condition.targetFieldCode]: { value: result.value } },
        });
      } else {
        if (!firstErrorReason) {
          firstErrorReason = result.reason;
        }
        if (!isProd) {
          console.warn(result.reason, { recordId, rowId: row.id });
        }
        if (row.id) {
          updatedRows.push({ id: row.id });
        }
      }
    }

    if (updatedRowCount === 0) {
      skipped.push({
        id: recordId,
        reason:
          firstErrorReason ||
          `${condition.targetFieldCode}: ${t('desktop.validation.error.targetFieldCode')}`,
      });
      continue;
    }

    recordsToUpdate.push({
      id: recordId,
      record: {
        [location.subtableCode]: {
          // kintone REST API では既存行の維持に { id } のみ、部分更新に更新対象列のみを指定可能
          value: updatedRows as unknown as kintoneAPI.field.Subtable['value'],
        },
      },
    });
  }

  return { recordsToUpdate, skipped };
};
