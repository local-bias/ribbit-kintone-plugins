import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { useMemo, useRef } from 'react';
import {
  type ColumnOption,
  getColumnOptionFromRecord,
  getColumnOptionsFromFieldProperty,
  getColumnOptionsFromRecords,
  isColumnFieldMovable,
} from '@/lib/column-field';
import { fuzzyMatch } from '@/lib/fuzzy-search';
import type { PluginCondition } from '@/schema/plugin-config';

/** カラーパレット（フォールバック用、最大12色） */
export const COLOR_PALETTE = [
  '#3b82f6',
  '#ef4444',
  '#f59e0b',
  '#22c55e',
  '#f97316',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#84cc16',
  '#fb923c',
  '#a855f7',
];

export interface KanbanCard {
  id: string;
  title: string;
  /** カラムフィールドの内部キー（レコード更新にも使用する値） */
  status: string;
  /** グループフィールドの内部キー */
  groupValue: string;
  assignees: string[];
  description: string;
  record: kintoneAPI.RecordData;
  extraFields: { label: string; value: string }[];
  sortValue: number;
  /** 期限の生値（YYYY-MM-DD or ISO、未設定時は空文字） */
  deadline: string;
  /** 期限の分類（色分け/フィルタ用） */
  deadlineBucket: DeadlineBucket;
  /** 期限までの日数（負数は超過、未設定時は null） */
  deadlineDaysLeft: number | null;
  /** 優先度の値（未設定時は空文字） */
  priority: string;
  /** 優先度バッジの色（未設定時は空文字） */
  priorityColor: string;
}

export type DeadlineBucket = 'overdue' | 'today' | 'soon' | 'future' | 'none';

/** カンバンボードに適用するフィルタ条件 */
export interface KanbanFilters {
  /** 担当者名（完全一致）。null = 指定なし */
  assignee: string | null;
  /** 優先度の値（完全一致）。null = 指定なし */
  priority: string | null;
  /** 期限バケット。null = 指定なし */
  deadlineBucket: DeadlineBucket | null;
}

export interface KanbanSubColumn {
  /** カラムの内部キー */
  status: string;
  /** カラムの表示ラベル */
  statusLabel: string;
  cards: KanbanCard[];
}

export interface KanbanColumnGroup {
  /** カラム（グループ）の内部キー */
  key: string;
  /** カラム（グループ）の表示ラベル */
  label: string;
  color: string;
  subColumns: KanbanSubColumn[];
  totalCards: number;
}

export interface KanbanLayoutResult {
  isGrouped: boolean;
  groups: KanbanColumnGroup[];
  statusOptions: ColumnOption[];
  groupOptions: ColumnOption[];
  /** カラムフィールドがカード移動によって変更できるか */
  isStatusMovable: boolean;
  /** グループフィールドがカード移動によって変更できるか */
  isGroupMovable: boolean;
}

/** 文字列から決定論的なハッシュインデックスを計算する */
function hashStringToIndex(value: string, max: number): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash) ^ value.charCodeAt(i);
    hash = hash >>> 0;
  }
  return hash % max;
}

/**
 * カラムに対する色を取得する（手動設定 > パレットフォールバック）。
 * 手動設定は内部キー・表示ラベルのどちらでも一致させる（ユーザー選択などキーと表示が異なるため）。
 */
function getColorForColumn(
  option: ColumnOption,
  manualMap: Map<string, string>,
  dynamicMap: Map<string, string>
): string {
  if (!option.key) {
    return '#94a3b8';
  }
  const manualColor = manualMap.get(option.key) ?? manualMap.get(option.label);
  if (manualColor !== undefined) {
    return manualColor;
  }
  const dynamicColor = dynamicMap.get(option.key);
  if (dynamicColor !== undefined) {
    return dynamicColor;
  }
  const index = hashStringToIndex(option.key, COLOR_PALETTE.length);
  const color = COLOR_PALETTE[index] ?? '#94a3b8';
  dynamicMap.set(option.key, color);
  return color;
}

/** 期限文字列を JST ベースで「今日との日数差」に変換し、バケット分類する */
export function classifyDeadline(raw: string): {
  bucket: DeadlineBucket;
  daysLeft: number | null;
} {
  if (!raw) {
    return { bucket: 'none', daysLeft: null };
  }
  // DATE は "YYYY-MM-DD"、DATETIME は ISO 文字列
  const datePart = raw.length >= 10 ? raw.slice(0, 10) : raw;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return { bucket: 'none', daysLeft: null };
  }
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  const daysLeft = Math.round(diffMs / (1000 * 60 * 60 * 24));
  let bucket: DeadlineBucket;
  if (daysLeft < 0) {
    bucket = 'overdue';
  } else if (daysLeft === 0) {
    bucket = 'today';
  } else if (daysLeft <= 3) {
    bucket = 'soon';
  } else {
    bucket = 'future';
  }
  return { bucket, daysLeft };
}

/** フィールドコードからフィールドタイプを引く（未取得・未設定時は空文字） */
function getFieldType(fieldCode: string, formFields: kintoneAPI.FieldProperty[]): string {
  if (!fieldCode) {
    return '';
  }
  return formFields.find((field) => field.code === fieldCode)?.type ?? '';
}

function getObjectDisplayValue(value: unknown): string {
  if (typeof value !== 'object' || value === null) {
    return '';
  }
  const objectValue = value as Record<string, unknown>;
  const candidate =
    objectValue.name ?? objectValue.label ?? objectValue.code ?? objectValue.fileKey;
  return typeof candidate === 'string' || typeof candidate === 'number' ? String(candidate) : '';
}

function getSubtableRowDisplayValue(value: unknown): string {
  if (typeof value !== 'object' || value === null) {
    return '';
  }
  const rowValue = (value as Record<string, unknown>).value;
  if (typeof rowValue !== 'object' || rowValue === null || Array.isArray(rowValue)) {
    return '';
  }

  return Object.values(rowValue)
    .map((field) => {
      if (typeof field !== 'object' || field === null || !('value' in field)) {
        return formatCardDisplayFieldValue(field);
      }
      return formatCardDisplayFieldValue((field as { value: unknown }).value);
    })
    .filter(Boolean)
    .join(' / ');
}

export function formatCardDisplayFieldValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item === null || item === undefined) {
          return '';
        }
        if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
          return String(item);
        }
        return getObjectDisplayValue(item) || getSubtableRowDisplayValue(item);
      })
      .filter(Boolean)
      .join(', ');
  }

  if (typeof value === 'object') {
    return getObjectDisplayValue(value) || getSubtableRowDisplayValue(value);
  }

  return String(value);
}

/** カード検索マッチング関数（メモ化用） */
function matchesSearch(card: KanbanCard, searchQuery: string): boolean {
  if (!searchQuery) {
    return true;
  }
  if (fuzzyMatch(card.title, searchQuery)) {
    return true;
  }
  if (card.assignees.some((a) => fuzzyMatch(a, searchQuery))) {
    return true;
  }
  if (fuzzyMatch(card.description, searchQuery)) {
    return true;
  }
  return false;
}

/** フィルタがいずれか設定されているか */
function hasAnyFilter(filters?: KanbanFilters): boolean {
  if (!filters) return false;
  return filters.assignee !== null || filters.priority !== null || filters.deadlineBucket !== null;
}

/** カード単体がフィルタ条件に一致するか */
function matchesFilters(card: KanbanCard, filters: KanbanFilters): boolean {
  if (filters.assignee && !card.assignees.includes(filters.assignee)) {
    return false;
  }
  if (filters.priority && card.priority !== filters.priority) {
    return false;
  }
  if (filters.deadlineBucket && card.deadlineBucket !== filters.deadlineBucket) {
    return false;
  }
  return true;
}

/** レコードデータからカンバンのレイアウト構造を構築する */
export function useKanbanLayout(params: {
  records: kintoneAPI.RecordData[];
  condition: PluginCondition;
  formFields: kintoneAPI.FieldProperty[];
  searchQuery: string;
  filters?: KanbanFilters;
  /** プロセス管理のステータス一覧（カラムにステータスフィールドを使う場合のみ利用） */
  processStatusOptions?: ColumnOption[];
}): KanbanLayoutResult {
  const { records, condition, formFields, searchQuery, filters, processStatusOptions } = params;

  // フィールドラベルマップをメモ化
  const fieldLabelMap = useMemo(
    () => new Map(formFields.map((f) => [f.code, f.label])),
    [formFields]
  );

  const fieldMetaSignature = useMemo(
    () => formFields.map((field) => `${field.code}:${field.type}:${field.label}`).join('\u0001'),
    [formFields]
  );

  // カラーマップをメモ化
  const manualColorMap = useMemo(
    () => new Map(condition.columnColors.map((c) => [c.value, c.color])),
    [condition.columnColors]
  );

  // 優先度カラーマップをメモ化
  const priorityColorMap = useMemo(
    () => new Map(condition.priorityColors.map((c) => [c.value, c.color])),
    [condition.priorityColors]
  );

  // 表示フィールドコードの安定化（配列参照ではなく内容ベース）
  const displayFieldCodes = useMemo(
    () => condition.cardDisplayFieldCodes.filter(Boolean),
    [condition.cardDisplayFieldCodes]
  );

  const isGrouped = !!condition.columnGroupFieldCode;

  const statusFieldType = useMemo(
    () => getFieldType(condition.statusFieldCode, formFields),
    [condition.statusFieldCode, formFields]
  );
  const groupFieldType = useMemo(
    () => getFieldType(condition.columnGroupFieldCode, formFields),
    [condition.columnGroupFieldCode, formFields]
  );

  const isStatusMovable = isColumnFieldMovable(statusFieldType);
  const isGroupMovable = isGrouped && isColumnFieldMovable(groupFieldType);

  // ステータス選択肢：
  // プロセス管理 > フィールド設定の選択肢 > レコード走査 の順に確度の高いものを採用する。
  // 前2者は records に非依存のため、レコード読み込み中もカラムが安定する。
  const statusOptionsFromMeta = useMemo(() => {
    if (statusFieldType === 'STATUS') {
      return processStatusOptions && processStatusOptions.length > 0 ? processStatusOptions : null;
    }
    return getColumnOptionsFromFieldProperty(
      formFields.find((field) => field.code === condition.statusFieldCode)
    );
  }, [statusFieldType, processStatusOptions, condition.statusFieldCode, formFields]);

  const statusOptions = useMemo(() => {
    if (statusOptionsFromMeta) return statusOptionsFromMeta;
    return getColumnOptionsFromRecords(records, condition.statusFieldCode, statusFieldType);
  }, [statusOptionsFromMeta, condition.statusFieldCode, statusFieldType, records]);

  // グループ選択肢
  const groupOptionsFromMeta = useMemo(() => {
    if (!isGrouped) return null;
    return getColumnOptionsFromFieldProperty(
      formFields.find((field) => field.code === condition.columnGroupFieldCode)
    );
  }, [isGrouped, condition.columnGroupFieldCode, formFields]);

  const groupOptions = useMemo(() => {
    if (!isGrouped) return EMPTY_OPTIONS;
    if (groupOptionsFromMeta && groupOptionsFromMeta.length > 0) return groupOptionsFromMeta;
    return getColumnOptionsFromRecords(records, condition.columnGroupFieldCode, groupFieldType);
  }, [isGrouped, groupOptionsFromMeta, condition.columnGroupFieldCode, groupFieldType, records]);

  // ── カードキャッシュ（レコード参照が同じなら同じカードオブジェクトを返す）
  // これにより、onStep で records 配列が再生成されても、既存カードの参照が維持され、
  // React.memo によるレンダリングスキップが有効になる。
  const cacheRef = useRef<{
    signature: string;
    cache: WeakMap<kintoneAPI.RecordData, KanbanCard>;
  }>({ signature: '', cache: new WeakMap() });

  // buildCard の依存情報をシグネチャ化
  const signature = useMemo(
    () =>
      [
        condition.titleFieldCode,
        condition.statusFieldCode,
        condition.columnGroupFieldCode,
        condition.assigneeFieldCode,
        condition.descriptionFieldCode,
        condition.sortFieldCode,
        condition.deadlineFieldCode,
        condition.priorityFieldCode,
        String(isGrouped),
        displayFieldCodes.join('\u0001'),
        fieldMetaSignature,
        // 優先度色マップはエントリ数＋内容をJSON化（通常小サイズ）
        JSON.stringify(condition.priorityColors),
      ].join('|'),
    [
      condition.titleFieldCode,
      condition.statusFieldCode,
      condition.columnGroupFieldCode,
      condition.assigneeFieldCode,
      condition.descriptionFieldCode,
      condition.sortFieldCode,
      condition.deadlineFieldCode,
      condition.priorityFieldCode,
      condition.priorityColors,
      isGrouped,
      displayFieldCodes,
      fieldMetaSignature,
    ]
  );

  // シグネチャ変更時のみキャッシュリセット
  if (cacheRef.current.signature !== signature) {
    cacheRef.current = { signature, cache: new WeakMap() };
  }

  const buildCard = useMemo(() => {
    return (record: kintoneAPI.RecordData): KanbanCard => {
      const cached = cacheRef.current.cache.get(record);
      if (cached) return cached;

      const id = (record.$id as { value: string })?.value ?? '';
      const title = (record[condition.titleFieldCode] as { value: string })?.value ?? '';
      const statusOption = getColumnOptionFromRecord(
        record,
        condition.statusFieldCode,
        statusFieldType
      );
      const groupOption = isGrouped
        ? getColumnOptionFromRecord(record, condition.columnGroupFieldCode, groupFieldType)
        : EMPTY_OPTION;

      const assigneeField = record[condition.assigneeFieldCode];
      const assignees: string[] = [];
      if (assigneeField && Array.isArray((assigneeField as { value: unknown[] }).value)) {
        for (const u of (assigneeField as { value: { name: string }[] }).value) {
          assignees.push(u.name);
        }
      }

      const description =
        (record[condition.descriptionFieldCode] as { value: string })?.value ?? '';

      const extraFields = displayFieldCodes.map((fc) => ({
        label: fieldLabelMap.get(fc) ?? fc,
        value: formatCardDisplayFieldValue((record[fc] as { value: unknown })?.value),
      }));

      const sortStr = condition.sortFieldCode
        ? String((record[condition.sortFieldCode] as { value: unknown })?.value ?? '')
        : '';
      const sortValue = sortStr ? Number(sortStr) : NaN;

      const deadline = condition.deadlineFieldCode
        ? ((record[condition.deadlineFieldCode] as { value: string })?.value ?? '')
        : '';
      const { bucket: deadlineBucket, daysLeft: deadlineDaysLeft } = classifyDeadline(deadline);

      const priority = condition.priorityFieldCode
        ? ((record[condition.priorityFieldCode] as { value: string })?.value ?? '')
        : '';
      const priorityColor = priority ? (priorityColorMap.get(priority) ?? '') : '';

      const card: KanbanCard = {
        id,
        title,
        status: statusOption.key,
        groupValue: groupOption.key,
        assignees,
        description,
        record,
        extraFields,
        sortValue,
        deadline,
        deadlineBucket,
        deadlineDaysLeft,
        priority,
        priorityColor,
      };
      cacheRef.current.cache.set(record, card);
      return card;
    };
  }, [
    condition.assigneeFieldCode,
    condition.columnGroupFieldCode,
    condition.deadlineFieldCode,
    condition.descriptionFieldCode,
    condition.priorityFieldCode,
    condition.sortFieldCode,
    condition.statusFieldCode,
    condition.titleFieldCode,
    displayFieldCodes,
    fieldLabelMap,
    groupFieldType,
    isGrouped,
    priorityColorMap,
    statusFieldType,
  ]);

  // カード配列を構築（メモ化キャッシュ付き）
  const allCardsUnfiltered = useMemo(() => records.map(buildCard), [records, buildCard]);

  // 検索 + フィルタを一括適用
  const anyFilter = hasAnyFilter(filters);
  const allCards = useMemo(() => {
    if (!searchQuery && !anyFilter) {
      return allCardsUnfiltered;
    }
    const result: KanbanCard[] = [];
    for (const card of allCardsUnfiltered) {
      if (searchQuery && !matchesSearch(card, searchQuery)) continue;
      if (filters && anyFilter && !matchesFilters(card, filters)) continue;
      result.push(card);
    }
    return result;
  }, [allCardsUnfiltered, searchQuery, anyFilter, filters]);

  // レイアウト構築（単一パス）
  return useMemo(() => {
    const dynamicColorMap = new Map<string, string>();
    const statusKeys = new Set(statusOptions.map((option) => option.key));

    if (isGrouped) {
      const groupKeys = new Set(groupOptions.map((option) => option.key));
      // ─── 2階層モード ─────────────
      // group → status → cards のネスト構造を一度の走査で構築
      type Bucket = Map<string, KanbanCard[]>; // status key -> cards
      const grouped = new Map<string, Bucket>();
      const unmatched: Bucket = new Map();

      const ensure = (bucket: Bucket, status: string): KanbanCard[] => {
        let arr = bucket.get(status);
        if (!arr) {
          arr = [];
          bucket.set(status, arr);
        }
        return arr;
      };

      for (const card of allCards) {
        const gVal = card.groupValue;
        const sVal = card.status;
        const targetBucket =
          gVal && groupKeys.has(gVal)
            ? (() => {
                let b = grouped.get(gVal);
                if (!b) {
                  b = new Map();
                  grouped.set(gVal, b);
                }
                return b;
              })()
            : unmatched;
        ensure(targetBucket, sVal).push(card);
      }

      const buildGroup = (groupOption: ColumnOption, bucket: Bucket): KanbanColumnGroup => {
        let total = 0;
        const subColumns: KanbanSubColumn[] = statusOptions.map((statusOption) => {
          const cards = bucket.get(statusOption.key);
          if (cards) {
            total += cards.length;
            sortCardsInPlace(cards);
            return { status: statusOption.key, statusLabel: statusOption.label, cards };
          }
          return { status: statusOption.key, statusLabel: statusOption.label, cards: EMPTY_CARDS };
        });
        // statusOptions に含まれない未知ステータスも集計に加える
        for (const [statusKey, cards] of bucket) {
          if (!statusKeys.has(statusKey)) total += cards.length;
        }
        return {
          key: groupOption.key,
          label: groupOption.label,
          color: getColorForColumn(groupOption, manualColorMap, dynamicColorMap),
          subColumns,
          totalCards: total,
        };
      };

      const groups: KanbanColumnGroup[] = groupOptions.map((groupOption) =>
        buildGroup(groupOption, grouped.get(groupOption.key) ?? new Map())
      );

      // 未マッチ（グループ未設定 or 未知グループ）
      if (unmatched.size > 0) {
        let total = 0;
        for (const cards of unmatched.values()) total += cards.length;
        if (total > 0) {
          groups.unshift(buildGroup(EMPTY_OPTION, unmatched));
        }
      }

      return {
        isGrouped: true,
        groups,
        statusOptions,
        groupOptions,
        isStatusMovable,
        isGroupMovable,
      };
    }

    // ─── 1階層モード（フラット） ─────────────
    const byStatus = new Map<string, KanbanCard[]>();
    const noStatus: KanbanCard[] = [];
    for (const card of allCards) {
      const s = card.status;
      if (!s || !statusKeys.has(s)) {
        noStatus.push(card);
        continue;
      }
      let arr = byStatus.get(s);
      if (!arr) {
        arr = [];
        byStatus.set(s, arr);
      }
      arr.push(card);
    }

    const groups: KanbanColumnGroup[] = statusOptions.map((statusOption) => {
      const cards = byStatus.get(statusOption.key) ?? [];
      sortCardsInPlace(cards);
      return {
        key: statusOption.key,
        label: statusOption.label,
        color: getColorForColumn(statusOption, manualColorMap, dynamicColorMap),
        subColumns: [{ status: statusOption.key, statusLabel: statusOption.label, cards }],
        totalCards: cards.length,
      };
    });

    if (noStatus.length > 0) {
      sortCardsInPlace(noStatus);
      groups.unshift({
        key: '',
        label: '',
        color: '#94a3b8',
        subColumns: [{ status: '', statusLabel: '', cards: noStatus }],
        totalCards: noStatus.length,
      });
    }

    return {
      isGrouped: false,
      groups,
      statusOptions,
      groupOptions: EMPTY_OPTIONS,
      isStatusMovable,
      isGroupMovable,
    };
  }, [
    allCards,
    isGrouped,
    statusOptions,
    groupOptions,
    manualColorMap,
    isStatusMovable,
    isGroupMovable,
  ]);
}

const EMPTY_OPTION: ColumnOption = { key: '', label: '' };
const EMPTY_OPTIONS: ColumnOption[] = [];

const EMPTY_CARDS: KanbanCard[] = [];

/** カード配列を in-place でソート（安定・昇順） */
function sortCardsInPlace(cards: KanbanCard[]): void {
  if (cards.length <= 1) return;
  cards.sort((a, b) => {
    const aHas = !Number.isNaN(a.sortValue);
    const bHas = !Number.isNaN(b.sortValue);
    if (aHas && bHas) {
      if (a.sortValue !== b.sortValue) {
        return a.sortValue - b.sortValue;
      }
    }
    if (aHas !== bHas) {
      return aHas ? -1 : 1;
    }
    return Number(a.id) - Number(b.id);
  });
}
