import {
  getAllRecords,
  getFieldValueAsString,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { evaluateCondition, type FieldConditionValue } from '@repo/kintone-react';
import { isDev } from '@/lib/global';
import { combineDstQuery, escapeQueryValue, isEmptyKeyValue } from '@/lib/query';
import type { PluginCondition } from '@/schema/plugin-config';
import { getDynamicDstQuery } from './actions';
import {
  type BridgeSkipReason,
  buildDstRecord,
  type DstProperties,
  type DstRecordValues,
  getDstGuestSpaceId,
} from './bridge-runner';

/** 1回のクエリにまとめるキー値の数 */
const QUERY_CHUNK_SIZE = 100;

/**
 * 1回のクエリの想定最大文字数
 *
 * kintoneのクエリには文字数の上限があるため、長いキー値が並んだ場合は
 * 件数の上限に達する前にクエリを分割します。
 */
const MAX_QUERY_LENGTH = 4000;

/** `in` 演算子でまとめて絞り込めるフィールドタイプ */
const IN_OPERATOR_TYPES: kintoneAPI.FieldPropertyType[] = [
  'RECORD_NUMBER',
  'SINGLE_LINE_TEXT',
  'LINK',
  'NUMBER',
  'CALC',
  'RADIO_BUTTON',
  'DROP_DOWN',
  'STATUS',
];

/** `=` の論理和でまとめて絞り込めるフィールドタイプ */
const EQUAL_OPERATOR_TYPES: kintoneAPI.FieldPropertyType[] = [
  'DATE',
  'DATETIME',
  'TIME',
  'CREATED_TIME',
  'UPDATED_TIME',
];

/**
 * 複数の値を持ちうる更新元フィールドタイプ
 *
 * これらは1レコードのキーが複数値になり、取得済みレコードとの突き合わせが
 * クエリの挙動と一致しないため、一括での照合対象から除外します。
 */
const MULTI_VALUE_FIELD_TYPES: kintoneAPI.Field['type'][] = [
  'CHECK_BOX',
  'MULTI_SELECT',
  'USER_SELECT',
  'GROUP_SELECT',
  'ORGANIZATION_SELECT',
  'FILE',
  'CATEGORY',
  'SUBTABLE',
];

/**
 * キーの突き合わせを一括で行えるかどうかを判定します
 *
 * 単一値かつ完全一致で比較できる組み合わせのみ一括照合の対象とし、
 * それ以外はレコードごとのクエリにフォールバックします。
 */
const isBatchableKeyPair = (params: {
  srcKeyField: kintoneAPI.Field;
  dstKeyFieldProperty: kintoneAPI.FieldProperty;
}): boolean => {
  const { srcKeyField, dstKeyFieldProperty } = params;
  if (MULTI_VALUE_FIELD_TYPES.includes(srcKeyField.type)) {
    return false;
  }
  return (
    IN_OPERATOR_TYPES.includes(dstKeyFieldProperty.type) ||
    EQUAL_OPERATOR_TYPES.includes(dstKeyFieldProperty.type)
  );
};

/**
 * 一覧ビューの絞り込み条件と、設定の実行条件(レガシークエリ)を結合します
 *
 * 一方が空の場合はもう一方のみを使用し、どちらも空の場合は絞り込みを行いません。
 */
export const buildSrcQuery = (viewQuery: string, srcQuery: string): string =>
  [viewQuery, srcQuery]
    .map((query) => query.trim())
    .filter((query) => query !== '')
    .map((query) => `(${query})`)
    .join(' and ');

/**
 * 更新元レコードを、モダン形式の実行条件で絞り込みます
 *
 * 条件が未設定の場合は絞り込みを行いません。
 */
export const filterSrcRecordsByConditions = (
  srcRecords: kintoneAPI.RecordData[],
  srcConditions: FieldConditionValue[]
): kintoneAPI.RecordData[] => {
  if (srcConditions.length === 0) {
    return srcRecords;
  }
  return srcRecords.filter((record) =>
    srcConditions.every((srcCondition) => evaluateCondition(srcCondition, record))
  );
};

/**
 * 複数のキー値をまとめて絞り込むクエリを組み立てます
 */
const buildBatchKeyQuery = (params: {
  dstKeyFieldProperty: kintoneAPI.FieldProperty;
  keyValues: string[];
}): string => {
  const { dstKeyFieldProperty, keyValues } = params;
  const { code, type } = dstKeyFieldProperty;

  if (IN_OPERATOR_TYPES.includes(type)) {
    const values = keyValues.map((value) => `"${escapeQueryValue(value)}"`).join(',');
    return `${code} in (${values})`;
  }
  const conditions = keyValues
    .map((value) => `${code} = "${escapeQueryValue(value)}"`)
    .join(' or ');
  return `(${conditions})`;
};

/**
 * 突き合わせに使用するキー文字列を求めます
 *
 * 数値系フィールドは表記ゆれ("100" と "100.0" など)を吸収するため数値として正規化します。
 */
const toExactMatchKey = (value: string, type: kintoneAPI.FieldPropertyType): string => {
  if (type !== 'NUMBER' && type !== 'CALC') {
    return value;
  }
  const numeric = Number(value);
  return Number.isNaN(numeric) ? value : String(numeric);
};

/**
 * 完全一致で突き合わせできなかった場合に使用する、ゆるいキー文字列を求めます
 *
 * kintoneのクエリは前後の空白や英字の大文字小文字を区別しない場合があるため、
 * 取得済みレコードを取りこぼさないための二段目の突き合わせに使用します。
 */
const toLooseMatchKey = (value: string): string => value.trim().toLowerCase();

/** 更新元レコードと、それに対応する連携先レコードの組 */
interface ResolvedPair {
  srcRecord: kintoneAPI.RecordData;
  dstRecords: kintoneAPI.RecordData[];
  /** 更新元レコードのキー値。連携先レコードの新規作成をまとめる際に使用します */
  keyValue: string;
}

interface ResolveResult {
  pairs: ResolvedPair[];
  /** キーフィールドが存在せず処理できなかった更新元レコードの件数 */
  srcKeyMissingCount: number;
  /** キーの値が空のため処理しなかった更新元レコードの件数 */
  srcKeyEmptyCount: number;
}

/** キーで照合できる更新元レコードと、照合できなかった件数の内訳 */
interface KeyedSrcRecords {
  /** `keyValue` は空でないことを確認済みの、文字列化したキー値 */
  targets: { srcRecord: kintoneAPI.RecordData; srcKeyField: kintoneAPI.Field; keyValue: string }[];
  srcKeyMissingCount: number;
  srcKeyEmptyCount: number;
}

/**
 * 更新元レコードを、キーで照合できるものとできないものに振り分けます
 *
 * キーが空のレコードは、連携先の「キーが空のレコード」すべてに一致してしまうため対象外とします。
 */
const partitionBySrcKey = (
  srcRecords: kintoneAPI.RecordData[],
  srcKeyFieldCode: string
): KeyedSrcRecords => {
  const targets: KeyedSrcRecords['targets'] = [];
  let srcKeyMissingCount = 0;
  let srcKeyEmptyCount = 0;
  for (const srcRecord of srcRecords) {
    const srcKeyField = srcRecord[srcKeyFieldCode];
    if (!srcKeyField) {
      srcKeyMissingCount += 1;
      continue;
    }
    // 空かどうかの判定と、照合に使う値を同じ文字列から求める
    const keyValue = getFieldValueAsString(srcKeyField);
    if (isEmptyKeyValue(keyValue)) {
      srcKeyEmptyCount += 1;
      continue;
    }
    targets.push({ srcRecord, srcKeyField, keyValue });
  }
  return { targets, srcKeyMissingCount, srcKeyEmptyCount };
};

/**
 * キー値を、1回のクエリに収まる単位へ分割します
 *
 * 件数の上限と、クエリの文字数の上限の両方を満たすように分割します。
 */
const chunkKeyValues = (params: {
  keyValues: string[];
  dstKeyFieldProperty: kintoneAPI.FieldProperty;
}): string[][] => {
  const { keyValues, dstKeyFieldProperty } = params;

  // `in` は値の羅列のみ、`=` の論理和はフィールドコードも値ごとに繰り返される
  const perValueOverhead = IN_OPERATOR_TYPES.includes(dstKeyFieldProperty.type)
    ? 4
    : dstKeyFieldProperty.code.length + 10;

  const chunks: string[][] = [];
  let current: string[] = [];
  let currentLength = 0;

  for (const keyValue of keyValues) {
    const length = escapeQueryValue(keyValue).length + perValueOverhead;
    const isFull = current.length >= QUERY_CHUNK_SIZE || currentLength + length > MAX_QUERY_LENGTH;
    if (current.length > 0 && isFull) {
      chunks.push(current);
      current = [];
      currentLength = 0;
    }
    current.push(keyValue);
    currentLength += length;
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
};

/**
 * 更新元レコードに対応する連携先レコードを、まとめて取得して突き合わせます
 *
 * キー値をチャンクに分けた `in` / `=` クエリで取得するため、
 * 連携先アプリへのリクエストは「レコード数 ÷ 100」程度に収まります。
 */
const resolveByBatch = async (params: {
  condition: PluginCondition;
  srcRecords: kintoneAPI.RecordData[];
  dstKeyFieldProperty: kintoneAPI.FieldProperty;
  onProgress: (done: number, total: number) => void;
}): Promise<ResolveResult> => {
  const { condition, srcRecords, dstKeyFieldProperty, onProgress } = params;
  const { srcKeyFieldCode, dstAppId, dstKeyFieldCode, dstQuery } = condition;

  const keyed = partitionBySrcKey(srcRecords, srcKeyFieldCode);
  const { targets } = keyed;

  const uniqueKeyValues = [...new Set(targets.map(({ keyValue }) => keyValue))];
  const keyValueChunks = chunkKeyValues({ keyValues: uniqueKeyValues, dstKeyFieldProperty });

  const dstRecords: kintoneAPI.RecordData[] = [];
  for (const [index, keyValues] of keyValueChunks.entries()) {
    const records = await getAllRecords({
      app: dstAppId,
      guestSpaceId: getDstGuestSpaceId(condition),
      query: combineDstQuery(dstQuery, buildBatchKeyQuery({ dstKeyFieldProperty, keyValues })),
      fields: ['$id', dstKeyFieldCode],
      debug: isDev,
    });
    dstRecords.push(...records);
    onProgress(index + 1, keyValueChunks.length);
  }

  // 取得した連携先レコードをキー値ごとに索引化する
  const exactIndex = new Map<string, kintoneAPI.RecordData[]>();
  const looseIndex = new Map<string, kintoneAPI.RecordData[]>();
  for (const dstRecord of dstRecords) {
    const dstKeyField = dstRecord[dstKeyFieldCode];
    if (!dstKeyField) {
      continue;
    }
    const value = getFieldValueAsString(dstKeyField);
    const exactKey = toExactMatchKey(value, dstKeyFieldProperty.type);
    const looseKey = toLooseMatchKey(exactKey);
    exactIndex.set(exactKey, [...(exactIndex.get(exactKey) ?? []), dstRecord]);
    looseIndex.set(looseKey, [...(looseIndex.get(looseKey) ?? []), dstRecord]);
  }

  const pairs = targets.map(({ srcRecord, keyValue }) => {
    const exactKey = toExactMatchKey(keyValue, dstKeyFieldProperty.type);
    const matched = exactIndex.get(exactKey) ?? looseIndex.get(toLooseMatchKey(exactKey)) ?? [];
    return { srcRecord, dstRecords: matched, keyValue };
  });

  return {
    pairs,
    srcKeyMissingCount: keyed.srcKeyMissingCount,
    srcKeyEmptyCount: keyed.srcKeyEmptyCount,
  };
};

/**
 * 更新元レコードごとにクエリを発行して、対応する連携先レコードを取得します
 *
 * 複数値を持つキーフィールドなど、一括での突き合わせができない場合に使用します。
 */
const resolveOneByOne = async (params: {
  condition: PluginCondition;
  srcRecords: kintoneAPI.RecordData[];
  dstKeyFieldProperty: kintoneAPI.FieldProperty;
  onProgress: (done: number, total: number) => void;
}): Promise<ResolveResult> => {
  const { condition, srcRecords, dstKeyFieldProperty, onProgress } = params;
  const { srcKeyFieldCode, dstAppId, dstKeyFieldCode, dstQuery } = condition;

  const { targets, srcKeyMissingCount, srcKeyEmptyCount } = partitionBySrcKey(
    srcRecords,
    srcKeyFieldCode
  );
  const pairs: ResolvedPair[] = [];

  for (const [index, { srcRecord, srcKeyField, keyValue }] of targets.entries()) {
    const records = await getAllRecords({
      app: dstAppId,
      guestSpaceId: getDstGuestSpaceId(condition),
      query: combineDstQuery(dstQuery, getDynamicDstQuery({ srcKeyField, dstKeyFieldProperty })),
      fields: ['$id', dstKeyFieldCode],
      debug: isDev,
    });

    pairs.push({ srcRecord, dstRecords: records, keyValue });
    onProgress(index + 1, targets.length);
  }

  return { pairs, srcKeyMissingCount, srcKeyEmptyCount };
};

/** まとめて送信する更新内容 */
export interface BulkBridgePlan {
  updates: { id: string; record: DstRecordValues }[];
  /** `key` は更新元レコードのキー値。再計画時の突き合わせに使用します */
  creates: { key: string; record: DstRecordValues }[];
  deleteIds: number[];
  /** 連携先レコードが存在せず、処理対象にならなかった更新元レコードの件数 */
  skippedCount: number;
  /** 処理できなかった理由 */
  skipReasons: BridgeSkipReason[];
}

const EMPTY_PLAN: BulkBridgePlan = {
  updates: [],
  creates: [],
  deleteIds: [],
  skippedCount: 0,
  skipReasons: [],
};

/**
 * 一括連携で送信する更新内容を組み立てます
 *
 * 連携先レコードの取得をまとめた上で、更新・作成・削除の内容をメモリ上で構築します。
 * この関数ではデータの書き込みは行いません。
 *
 * @param params.onProgress - 連携先レコードの取得進捗を受け取るコールバック
 */
export const planBulkBridge = async (params: {
  condition: PluginCondition;
  srcRecords: kintoneAPI.RecordData[];
  dstProperties: DstProperties;
  onProgress: (done: number, total: number) => void;
}): Promise<BulkBridgePlan> => {
  const { condition, srcRecords, dstProperties, onProgress } = params;
  const { srcKeyFieldCode, dstAppId, dstKeyFieldCode } = condition;

  if (srcRecords.length === 0) {
    return EMPTY_PLAN;
  }

  const dstKeyFieldProperty = Object.values(dstProperties).find(
    (property) => property.code === dstKeyFieldCode
  );
  if (!dstKeyFieldProperty) {
    return {
      ...EMPTY_PLAN,
      skippedCount: srcRecords.length,
      skipReasons: [{ code: 'dstKeyFieldNotFound', appId: dstAppId, fieldCode: dstKeyFieldCode }],
    };
  }

  const firstSrcKeyField = srcRecords
    .map((srcRecord) => srcRecord[srcKeyFieldCode])
    .find((field) => field !== undefined);

  const isBatchable =
    firstSrcKeyField !== undefined &&
    isBatchableKeyPair({ srcKeyField: firstSrcKeyField, dstKeyFieldProperty });

  const resolve = isBatchable ? resolveByBatch : resolveOneByOne;
  const { pairs, srcKeyMissingCount, srcKeyEmptyCount } = await resolve({
    condition,
    srcRecords,
    dstKeyFieldProperty,
    onProgress,
  });

  const skipReasons: BridgeSkipReason[] = [];
  if (srcKeyMissingCount > 0) {
    skipReasons.push({ code: 'srcKeyFieldNotFound', fieldCode: srcKeyFieldCode });
  }
  if (srcKeyEmptyCount > 0) {
    skipReasons.push({ code: 'srcKeyEmpty', fieldCode: srcKeyFieldCode });
  }
  /** 連携先を照合する前に除外した更新元レコードの件数 */
  const unresolvedCount = srcKeyMissingCount + srcKeyEmptyCount;

  if (condition.deleteRelatedRecords) {
    const deleteIds = new Set<number>();
    let skippedCount = unresolvedCount;
    for (const { dstRecords } of pairs) {
      if (dstRecords.length === 0) {
        skippedCount += 1;
        continue;
      }
      for (const dstRecord of dstRecords) {
        deleteIds.add(Number(dstRecord.$id?.value));
      }
    }
    if (skippedCount > unresolvedCount) {
      skipReasons.push({ code: 'deleteTargetNotFound' });
    }
    return { ...EMPTY_PLAN, deleteIds: [...deleteIds], skippedCount, skipReasons };
  }

  // 同じ連携先レコード・同じキーが複数回対象になった場合は、
  // 逐次実行したときと同じく最後の更新元レコードの内容を採用する
  const updatesById = new Map<string, DstRecordValues>();
  const createsByKey = new Map<string, DstRecordValues>();
  let skippedCount = unresolvedCount;

  for (const { srcRecord, dstRecords, keyValue } of pairs) {
    if (dstRecords.length === 0) {
      if (!condition.createIfNotExists) {
        skippedCount += 1;
        continue;
      }
      // 同じキーの更新元レコードが複数ある場合、逐次実行では1件目の作成後に
      // 2件目が更新されるため、作成は1件にまとめる
      const createKey = toExactMatchKey(keyValue, dstKeyFieldProperty.type);
      createsByKey.set(createKey, buildDstRecord({ condition, srcRecord, dstProperties }));
      continue;
    }
    const record = buildDstRecord({ condition, srcRecord, dstProperties });
    for (const dstRecord of dstRecords) {
      updatesById.set(dstRecord.$id?.value as string, record);
    }
  }

  if (skippedCount > unresolvedCount) {
    skipReasons.push({ code: 'dstRecordNotFound' });
  }

  return {
    updates: [...updatesById].map(([id, record]) => ({ id, record })),
    creates: [...createsByKey].map(([key, record]) => ({ key, record })),
    deleteIds: [],
    skippedCount,
    skipReasons,
  };
};

/**
 * 最新の計画を、利用者が承認した計画の範囲内へ絞り込みます
 *
 * 確認ダイアログの表示中に他のユーザーがデータを変更する可能性があるため、
 * 実行直前に計画を作り直しますが、その結果が承認された内容を超えてはいけません。
 * 承認時に存在しなかった更新・作成・削除は、ここで取り除かれます。
 *
 * @param approved - 利用者が承認した計画
 * @param latest - 実行直前に作り直した計画
 * @returns 承認された範囲に収まる計画
 */
export const intersectBulkBridgePlans = (
  approved: BulkBridgePlan,
  latest: BulkBridgePlan
): BulkBridgePlan => {
  const approvedUpdateIds = new Set(approved.updates.map(({ id }) => id));
  const approvedCreateKeys = new Set(approved.creates.map(({ key }) => key));
  const approvedDeleteIds = new Set(approved.deleteIds);

  return {
    updates: latest.updates.filter(({ id }) => approvedUpdateIds.has(id)),
    creates: latest.creates.filter(({ key }) => approvedCreateKeys.has(key)),
    deleteIds: latest.deleteIds.filter((id) => approvedDeleteIds.has(id)),
    skippedCount: latest.skippedCount,
    skipReasons: latest.skipReasons,
  };
};
