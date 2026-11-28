import {
  type AddRecordParams,
  addRecord,
  deleteAllRecords,
  getAllRecords,
  getFormFields,
  type kintoneAPI,
  type UpdateAllRecordsParams,
  updateAllRecords,
} from '@konomi-app/kintone-utilities';
import { isDev } from '@/lib/global';
import { combineDstQuery, isEmptyKeyField } from '@/lib/query';
import type { PluginCondition } from '@/schema/plugin-config';
import { getDynamicDstQuery, resolveBindingValue } from './actions';

export type DstProperties = Awaited<ReturnType<typeof getFormFields>>['properties'];

/** 更新先レコードに設定する値の集合 */
export type DstRecordValues = AddRecordParams['record'];

/** 連携処理がスキップされた理由 */
export type BridgeSkipReason =
  | { code: 'srcKeyFieldNotFound'; fieldCode: string }
  | { code: 'srcKeyEmpty'; fieldCode: string }
  | { code: 'dstKeyFieldNotFound'; appId: string; fieldCode: string }
  | { code: 'dstRecordNotFound' }
  | { code: 'deleteTargetNotFound' };

/** 1件の更新元レコードに対する連携処理の結果 */
export type BridgeOutcome =
  | { type: 'updated'; count: number }
  | { type: 'created' }
  | { type: 'deleted'; count: number }
  | { type: 'skipped'; reason: BridgeSkipReason };

/**
 * 更新先アプリへのアクセスに必要なゲストスペースIDを求めます
 */
export const getDstGuestSpaceId = (condition: PluginCondition): string | undefined =>
  condition.isDstAppGuestSpace ? (condition.dstSpaceId ?? undefined) : undefined;

/**
 * 更新先アプリのフィールド情報を取得します
 *
 * 一括連携では設定ごとに1度だけ取得し、レコード間で使い回します
 */
export const fetchDstProperties = async (condition: PluginCondition): Promise<DstProperties> => {
  const { properties } = await getFormFields({
    app: condition.dstAppId,
    guestSpaceId: getDstGuestSpaceId(condition),
    debug: isDev,
  });
  return properties;
};

/**
 * 更新元レコードの値から、更新先レコードに設定する値を組み立てます
 *
 * 更新先に存在しないフィールドや、値を解決できなかった紐づけ設定はスキップされます
 */
export const buildDstRecord = (params: {
  condition: PluginCondition;
  srcRecord: kintoneAPI.RecordData;
  dstProperties: DstProperties;
}): DstRecordValues => {
  const { condition, srcRecord, dstProperties } = params;

  const dstRecord: DstRecordValues = {};
  for (const binding of condition.bindings) {
    const dstProperty = dstProperties[binding.dstFieldCode];
    if (!dstProperty) {
      console.warn(
        `更新先アプリのフィールド: ${binding.dstFieldCode} が存在しないため、スキップされました`
      );
      continue;
    }
    const value = resolveBindingValue({
      binding,
      srcRecord,
      dstPropertyType: dstProperty.type,
    });
    if (value === null) {
      console.warn(`バインディング ${binding.id} の値を解決できなかったため、スキップされました`);
      continue;
    }
    dstRecord[binding.dstFieldCode] = { value };
  }
  return dstRecord;
};

/**
 * 1つの連携設定を、1件の更新元レコードに対して実行します
 *
 * 実行条件(srcConditions / srcQuery)の判定は呼び出し元の責務です。
 * エラーは呼び出し元でハンドリングできるようそのまま送出します。
 *
 * @returns 実行結果。処理が行われなかった場合は`skipped`を返します
 */
export const runBridgeForRecord = async (params: {
  condition: PluginCondition;
  srcRecord: kintoneAPI.RecordData;
  dstProperties: DstProperties;
}): Promise<BridgeOutcome> => {
  const { condition, srcRecord, dstProperties } = params;
  const { srcKeyFieldCode, dstAppId, dstKeyFieldCode, dstQuery, bindings } = condition;

  const guestSpaceId = getDstGuestSpaceId(condition);

  const srcKeyField = srcRecord[srcKeyFieldCode];
  if (!srcKeyField) {
    return {
      type: 'skipped',
      reason: { code: 'srcKeyFieldNotFound', fieldCode: srcKeyFieldCode },
    };
  }
  // 空のキーで検索すると、連携先の「キーが空のレコード」すべてが対象になってしまう
  if (isEmptyKeyField(srcKeyField)) {
    return { type: 'skipped', reason: { code: 'srcKeyEmpty', fieldCode: srcKeyFieldCode } };
  }

  const dstKeyFieldProperty = Object.values(dstProperties).find(
    (property) => property.code === dstKeyFieldCode
  );
  if (!dstKeyFieldProperty) {
    return {
      type: 'skipped',
      reason: { code: 'dstKeyFieldNotFound', appId: dstAppId, fieldCode: dstKeyFieldCode },
    };
  }

  const combinedDstQuery = combineDstQuery(
    dstQuery,
    getDynamicDstQuery({ srcKeyField, dstKeyFieldProperty })
  );

  // 連携先レコードを削除する設定
  if (condition.deleteRelatedRecords) {
    const dstRecords = await getAllRecords({
      app: dstAppId,
      guestSpaceId,
      query: combinedDstQuery,
      fields: ['$id'],
      debug: isDev,
    });

    if (dstRecords.length === 0) {
      return { type: 'skipped', reason: { code: 'deleteTargetNotFound' } };
    }

    await deleteAllRecords({
      app: Number(dstAppId),
      ids: dstRecords.map((record) => Number(record.$id?.value)),
      guestSpaceId,
      debug: isDev,
    });
    return { type: 'deleted', count: dstRecords.length };
  }

  // 連携先レコードを更新、存在しない場合は設定に応じて作成する
  const dstRecords = await getAllRecords({
    app: dstAppId,
    guestSpaceId,
    query: combinedDstQuery,
    fields: ['$id', ...bindings.map((binding) => binding.dstFieldCode)],
    debug: isDev,
  });

  if (dstRecords.length === 0) {
    if (!condition.createIfNotExists) {
      return { type: 'skipped', reason: { code: 'dstRecordNotFound' } };
    }
    await addRecord({
      app: dstAppId,
      guestSpaceId,
      record: buildDstRecord({ condition, srcRecord, dstProperties }),
      debug: isDev,
    });
    return { type: 'created' };
  }

  const dstNewRecords: UpdateAllRecordsParams['records'] = dstRecords.map((record) => ({
    id: record.$id?.value as string,
    record: buildDstRecord({ condition, srcRecord, dstProperties }),
  }));

  const { records: results } = await updateAllRecords({
    app: dstAppId,
    guestSpaceId,
    records: dstNewRecords,
    debug: isDev,
  });

  return { type: 'updated', count: results.length };
};

/**
 * 連携結果を、レコード単位の実行ログとして表示するメッセージに変換します
 */
export const describeBridgeOutcome = (appName: string, outcome: BridgeOutcome): string => {
  switch (outcome.type) {
    case 'updated':
      return `${appName}: 対象レコード${outcome.count}件を更新しました`;
    case 'created':
      return `${appName}: 対象レコードが存在しなかったため、新規作成しました`;
    case 'deleted':
      return `${appName}: 対象レコード${outcome.count}件を削除しました`;
    case 'skipped':
      switch (outcome.reason.code) {
        case 'srcKeyFieldNotFound':
          return `${appName}: フィールドコード: ${outcome.reason.fieldCode} が存在しないため、処理をスキップしました`;
        case 'srcKeyEmpty':
          return `${appName}: キーフィールド: ${outcome.reason.fieldCode} の値が空のため、処理をスキップしました`;
        case 'dstKeyFieldNotFound':
          return `${appName}: ${outcome.reason.appId}にフィールドコード: ${outcome.reason.fieldCode} が存在しないため、処理をスキップしました`;
        case 'dstRecordNotFound':
          return `${appName}: 対象レコードが存在しないため、データは更新されませんでした`;
        case 'deleteTargetNotFound':
          return `${appName}: 削除対象のレコードが存在しませんでした`;
      }
  }
};
