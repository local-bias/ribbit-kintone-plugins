import type {
  GetYuruCharaOptions,
  getSortFromQuery,
  kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { atom } from 'jotai';
import { observe } from 'jotai-effect';
import { atomFamily } from 'jotai-family';
import type { ChangeEvent } from 'react';
import { smartViewEdition } from '#edition';
import {
  LOCAL_STORAGE_KEY,
  URL_SEARCH_PARAMS_EXTRACTED_PREFIX,
  URL_SYNC_DEBOUNCE_MS,
} from '@/lib/constants';
import { isDev } from '@/lib/global';
import { store } from '@/lib/store';
import type { SubtableFieldInfo } from '@/lib/subtable';
import type {
  PluginCondition,
  PluginExtractedSearchCondition,
  PluginJoinCondition,
  PluginTableDensity,
  PluginViewField,
  PluginViewType,
} from '@/schema/plugin-config';
import type { ViewError } from '../lib/view-error';
import { cybozuUserCodeAtom } from './cybozu';
import {
  currentAppFieldPropertiesAtom,
  currentAppIdAtom,
  fieldPropertiesAtom,
  subtableFieldInfoMapAtom,
} from './kintone';
import { paginationIndexAtom } from './pagination';
import { visibleFieldsAtom } from './visible-fields';

/**
 * プラグインの設定情報から、画面表示に必要な情報を補完したテーブルのカラム情報
 */
export type ResolvedTableColumnProps = PluginViewField & {
  appId: string;
  subtableField: SubtableFieldInfo | null;
  /** 1:n の複数行展開が有効な結合設定に属する列か */
  isMultipleJoinRows: boolean;
};

export const pluginConditionAtom = atom<PluginCondition | null>(null);

export const yuruCharaOptionsAtom = atom<GetYuruCharaOptions>((get) => {
  const condition = get(pluginConditionAtom);
  return {
    isCaseSensitive: condition?.isCaseSensitive ?? false,
    isKatakanaSensitive: condition?.isKatakanaSensitive ?? false,
    isHankakuKatakanaSensitive: condition?.isHankakuKatakanaSensitive ?? false,
    isZenkakuEisujiSensitive: condition?.isZenkakuEisujiSensitive ?? false,
    isHebonSensitive: condition?.isHebonSensitive ?? false,
    isHyphenSensitive: false,
  };
});

export const resolvedTableColumnsAtom = atom<ResolvedTableColumnProps[]>((get) => {
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return [];
  }

  // isViewFieldsControlEnabledが有効な場合は動的に変更可能なvisibleFieldsAtomを使用
  // そうでない場合は従来通りcondition.viewFieldsを使用
  const viewFields: PluginViewField[] = condition.isViewFieldsControlEnabled
    ? get(visibleFieldsAtom)
    : condition.viewFields;

  const joinConditions = get(validJoinConditionsAtom);
  const maxMinigraphFields = smartViewEdition.limits.maxMinigraphFields;
  let minigraphEnabledCount = 0;

  // isEditOnly: true のフィールドは一覧に表示しない
  const tableColumns = viewFields
    .filter((field) => !field.isEditOnly)
    .map((field) => {
      const isMiniGraphEnabled =
        maxMinigraphFields === null
          ? field.isMiniGraphEnabled
          : (field.isMiniGraphEnabled ?? false) && minigraphEnabledCount < maxMinigraphFields;
      if (maxMinigraphFields !== null && isMiniGraphEnabled) {
        minigraphEnabledCount += 1;
      }

      const joinConditionId = field.joinConditionId;
      const joinCondition = joinConditions.find((j) => j.id === joinConditionId);
      if (!joinCondition) {
        const appId = String(get(currentAppIdAtom));
        return {
          ...field,
          isMiniGraphEnabled,
          appId,
          subtableField: get(subtableFieldInfoMapAtom(appId)).get(field.fieldCode) ?? null,
          isMultipleJoinRows: false,
        };
      }
      return {
        ...field,
        isMiniGraphEnabled,
        appId: joinCondition.dstAppId,
        subtableField:
          get(subtableFieldInfoMapAtom(joinCondition.dstAppId)).get(field.fieldCode) ?? null,
        isMultipleJoinRows: joinCondition.isMultipleRowsEnabled,
      };
    });
  return tableColumns;
});

/**
 * 編集ダイアログに表示するカラム情報
 * isEditOnly: true のフィールドも含む（一覧には表示されないが編集画面には表示される）
 */
export const resolvedEditorColumnsAtom = atom<ResolvedTableColumnProps[]>((get) => {
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return [];
  }

  // 編集画面には常にcondition.viewFieldsの全フィールドを使用（isEditOnlyを含む）
  const viewFields: PluginViewField[] = condition.viewFields;

  const joinConditions = get(validJoinConditionsAtom);
  return viewFields
    .filter((field) => field.isEditable || field.isEditOnly)
    .map((field) => {
      const joinConditionId = field.joinConditionId;
      const joinCondition = joinConditions.find((j) => j.id === joinConditionId);
      if (!joinCondition) {
        const appId = String(get(currentAppIdAtom));
        return {
          ...field,
          appId,
          subtableField: get(subtableFieldInfoMapAtom(appId)).get(field.fieldCode) ?? null,
          isMultipleJoinRows: false,
        };
      }
      return {
        ...field,
        appId: joinCondition.dstAppId,
        subtableField:
          get(subtableFieldInfoMapAtom(joinCondition.dstAppId)).get(field.fieldCode) ?? null,
        isMultipleJoinRows: joinCondition.isMultipleRowsEnabled,
      };
    })
    .filter((field) => !field.subtableField && !field.isMultipleJoinRows);
});

export const defaultSortConditionAtom = atom<ReturnType<typeof getSortFromQuery>>([]);

export const extractedSearchConditionsAtom = atomFamily((_index: number) =>
  atom<PluginExtractedSearchCondition | null>(null)
);

/**
 * 追加の検索フォームの対象フィールドが属するアプリのID
 *
 * 結合先アプリのフィールドを対象とする場合は結合先アプリのID、
 * それ以外(結合設定が無効になっている場合を含む)は自アプリのIDを返す。
 */
export const extractedInputAppIdAtom = atomFamily((joinConditionId: string | null) =>
  atom<string>((get) => {
    if (!joinConditionId) {
      return get(currentAppIdAtom);
    }
    const joinCondition = get(validJoinConditionsAtom).find((j) => j.id === joinConditionId);
    return joinCondition?.dstAppId ?? get(currentAppIdAtom);
  })
);

/** 追加の検索フォームの対象フィールドが属するアプリのフィールド定義 */
export const extractedInputAppFieldPropertiesAtom = atomFamily((joinConditionId: string | null) =>
  atom<kintoneAPI.FieldProperties>((get) =>
    get(fieldPropertiesAtom(get(extractedInputAppIdAtom(joinConditionId))))
  )
);

export const handleExtractedSearchInputChangeAtom = atomFamily((index: number) =>
  atom(null, (_, set, event: ChangeEvent<HTMLInputElement>) => {
    set(extractedSearchConditionsAtom(index), (condition) =>
      condition ? { ...condition, value: event.target.value } : condition
    );
    set(paginationIndexAtom, 1);
  })
);

export const handleExtractedSearchAutocompleteChangeAtom = atomFamily((index: number) =>
  atom(null, (_, set, __: unknown, value: string | null) => {
    set(extractedSearchConditionsAtom(index), (condition) =>
      condition ? { ...condition, value: value ?? '' } : condition
    );
    set(paginationIndexAtom, 1);
  })
);

export const handleExtractedSearchMultiSelectChangeAtom = atomFamily((index: number) =>
  atom(null, (_, set, __: unknown, value: string[]) => {
    set(extractedSearchConditionsAtom(index), (condition) =>
      condition ? { ...condition, value } : condition
    );
    set(paginationIndexAtom, 1);
  })
);

// 追加の検索フィールドの値をURLクエリパラメータに同期する
// (`searchTextAtom` と同じ仕組みで、ブラウザの戻る/進むで状態を保持できるようにする)
let extractedUrlSyncTimerId: number | undefined;

observe((get) => {
  const condition = get(pluginConditionAtom);
  if (typeof window === 'undefined') {
    return;
  }
  window.clearTimeout(extractedUrlSyncTimerId);
  extractedUrlSyncTimerId = undefined;
  if (!condition || typeof location === 'undefined' || typeof history === 'undefined') {
    return;
  }
  // atomの依存関係を登録するため、値の読み取りはデバウンス前に同期的に行う
  const entries = condition.extractedInputs.map((_, index) => {
    const key = `${URL_SEARCH_PARAMS_EXTRACTED_PREFIX}${index}`;
    const searchCondition = get(extractedSearchConditionsAtom(index));
    const value = searchCondition?.value;
    let serialized = '';
    if (Array.isArray(value)) {
      serialized = value.length ? JSON.stringify(value) : '';
    } else if (typeof value === 'string') {
      serialized = value;
    }
    return { key, serialized };
  });

  const currentParams = new URLSearchParams(location.search);
  const needsSync = entries.some(({ key, serialized }) =>
    !serialized ? currentParams.has(key) : currentParams.get(key) !== serialized
  );
  if (!needsSync) {
    return;
  }

  extractedUrlSyncTimerId = window.setTimeout(() => {
    extractedUrlSyncTimerId = undefined;
    if (typeof location === 'undefined' || typeof history === 'undefined') {
      return;
    }
    const url = new URL(location.href);
    let mutated = false;
    for (const { key, serialized } of entries) {
      if (!serialized) {
        if (url.searchParams.has(key)) {
          url.searchParams.delete(key);
          mutated = true;
        }
      } else if (url.searchParams.get(key) !== serialized) {
        url.searchParams.set(key, serialized);
        mutated = true;
      }
    }
    if (mutated) {
      history.replaceState(null, '', url.toString());
    }
  }, URL_SYNC_DEBOUNCE_MS);
}, store);

export const viewTypeAtom = atom<PluginViewType>('table');

export const handleViewTypeChangeAtom = atom(null, (_, set, value: PluginViewType) => {
  set(viewTypeAtom, value);
});

type TableDensityCssVariables = Readonly<Record<string, string>>;

const TABLE_DENSITY_CSS_VARIABLES: Record<PluginTableDensity, TableDensityCssVariables> = {
  default: {
    '--ribbit-svp-table-cell-padding': '8px 15px',
    '--ribbit-svp-table-edge-cell-padding': '8px 10px',
    '--ribbit-svp-table-action-cell-padding': '8px 10px',
    '--ribbit-svp-table-action-cell-padding-mobile': '8px 5px',
    '--ribbit-svp-table-border-color': '#0002',
    '--ribbit-svp-table-row-border-width': '0px',
    '--ribbit-svp-table-zebra-background': '#f5f5f5',
    '--ribbit-svp-table-icon-size': '24px',
  },
  compact: {
    '--ribbit-svp-table-cell-padding': '0 8px',
    '--ribbit-svp-table-edge-cell-padding': '0 6px',
    '--ribbit-svp-table-action-cell-padding': '0 6px',
    '--ribbit-svp-table-action-cell-padding-mobile': '4px 4px',
    '--ribbit-svp-table-border-color': '#0002',
    '--ribbit-svp-table-row-border-width': '1px',
    '--ribbit-svp-table-zebra-background': '#fff',
    '--ribbit-svp-table-icon-size': '20px',
  },
};

const isPluginTableDensity = (value: string | null): value is PluginTableDensity =>
  value === 'default' || value === 'compact';

const getTableDensityUserKey = (userCode: string): string => {
  if (userCode) {
    return `code:${userCode}`;
  }
  const userId = kintone.getLoginUser()?.id;
  return userId ? `id:${userId}` : 'anonymous';
};

const encodeTableDensityStorageKeySegment = (value: string): string => encodeURIComponent(value);

const getTableDensityStorageKey = (appId: string, conditionId: string, userKey: string): string =>
  `${LOCAL_STORAGE_KEY}:table-density:${[appId, conditionId, userKey]
    .map(encodeTableDensityStorageKeySegment)
    .join(':')}`;

// テーブル行を再レンダリングせず、CSS変数だけを切り替えるためにDOMへ直接反映する。
const applyTableDensityCssVariables = (density: PluginTableDensity): void => {
  const variables = TABLE_DENSITY_CSS_VARIABLES[density];
  for (const [property, value] of Object.entries(variables)) {
    document.body.style.setProperty(property, value);
  }
};

const restoreTableDensity = (storageKey: string, fallback: PluginTableDensity) => {
  try {
    const stored = localStorage.getItem(storageKey);
    if (isPluginTableDensity(stored)) {
      return stored;
    }
    if (stored !== null) {
      localStorage.removeItem(storageKey);
    }
  } catch (error) {
    if (isDev) {
      console.warn('Failed to restore table density preference', error);
    }
    return fallback;
  }
  return fallback;
};

export const tableDensityAtom = atom<PluginTableDensity>('default');

export const initializeTableDensityAtom = atom(null, (get, set) => {
  const condition = get(pluginConditionAtom);
  const defaultDensity = condition?.defaultTableDensity ?? 'default';
  const density = condition?.isTableDensityControlShown
    ? restoreTableDensity(
        getTableDensityStorageKey(
          get(currentAppIdAtom),
          condition.id,
          getTableDensityUserKey(get(cybozuUserCodeAtom))
        ),
        defaultDensity
      )
    : defaultDensity;

  set(tableDensityAtom, density);
  applyTableDensityCssVariables(density);
});

export const handleTableDensityChangeAtom = atom(null, (get, set, value: PluginTableDensity) => {
  set(tableDensityAtom, value);
  applyTableDensityCssVariables(value);

  const condition = get(pluginConditionAtom);
  if (!condition?.isTableDensityControlShown) {
    return;
  }

  try {
    localStorage.setItem(
      getTableDensityStorageKey(
        get(currentAppIdAtom),
        condition.id,
        getTableDensityUserKey(get(cybozuUserCodeAtom))
      ),
      value
    );
  } catch (error) {
    if (isDev) {
      console.warn('Failed to persist table density preference', error);
    }
    // localStorage が使えない環境では現在の表示だけを切り替える
  }
});

export const cardImageFieldCodeAtom = atom<string | null>((get) => {
  const tableColumns = get(resolvedTableColumnsAtom);
  const appProperties = get(currentAppFieldPropertiesAtom);
  if (!Object.keys(appProperties).length) {
    return null;
  }
  return (
    tableColumns.find((column) => {
      if (column.subtableField) {
        return false;
      }
      const property = appProperties[column.fieldCode] as kintoneAPI.FieldProperty | undefined;
      return property?.type === 'FILE';
    })?.fieldCode ?? null
  );
});

export const cardViewFieldsAtom = atom((get) => {
  const tableColumn = get(resolvedTableColumnsAtom);
  const imageFieldCode = get(cardImageFieldCodeAtom);
  return tableColumn.filter((column) => column.fieldCode !== imageFieldCode);
});

/**
 * レコードの取得に失敗し、一覧を表示できない場合のエラー情報
 *
 * 原因が特定できるものは種類ごとに専用のフォールバックUIを表示するため、
 * メッセージだけでなくエラーコードを含めて保持する
 */
export const errorAtom = atom<ViewError | null>(null);

export const deleteTargetRecordIdAtom = atom<string | null>(null);
export const popoverAnchorElementAtom = atom<HTMLElement | null>(null);

export const isActionCellShownAtom = atom<boolean>((get) => {
  if (!smartViewEdition.features.edit && !smartViewEdition.features.delete) {
    return false;
  }
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return false;
  }
  return condition.isEditable || condition.isDeletable;
});

/**
 * 有効な固定列数（viewFieldsの数を超えないようにクランプ）
 */
export const effectiveFrozenFieldCountAtom = atom<number>((get) => {
  const condition = get(pluginConditionAtom);
  if (!condition?.frozenFieldCount) {
    return 0;
  }
  const viewFields: PluginViewField[] = condition.isViewFieldsControlEnabled
    ? get(visibleFieldsAtom)
    : condition.viewFields;
  const tableFields = viewFields.filter((f) => !f.isEditOnly);
  return Math.min(condition.frozenFieldCount, tableFields.length);
});

export const validJoinConditionsAtom = atom<
  (PluginJoinCondition & { validFieldCodes: string[] })[]
>((get) => {
  if (!smartViewEdition.features.join) {
    return [];
  }
  const condition = get(pluginConditionAtom);
  if (!condition) {
    return [];
  }
  const { joinConditions, viewFields, extractedInputs } = condition;

  // 結合設定ごとに、参照されているフィールドコードを集約する。
  // 一覧の表示フィールドだけでなく、追加の検索フォームの対象フィールドも
  // 結合先アプリから取得する必要があるため、両方を対象にする。
  const referencedFieldCodes = new Map<string, Set<string>>();
  const reference = (joinConditionId: string, fieldCode: string) => {
    const fieldCodes = referencedFieldCodes.get(joinConditionId) ?? new Set<string>();
    if (fieldCode) {
      fieldCodes.add(fieldCode);
    }
    referencedFieldCodes.set(joinConditionId, fieldCodes);
  };
  for (const field of viewFields) {
    if (field.joinConditionId) {
      reference(field.joinConditionId, field.fieldCode);
    }
  }
  for (const input of extractedInputs) {
    if (input.joinConditionId) {
      reference(input.joinConditionId, input.fieldCode);
    }
  }

  const validJoinConditions = joinConditions
    .filter((j) => !!j.dstAppId && !!j.srcKeyFieldCode && !!j.dstKeyFieldCode)
    .flatMap((j) => {
      const fieldCodes = referencedFieldCodes.get(j.id);
      // 表示フィールド・追加の検索フォームのいずれからも参照されていない結合設定は無効
      if (!fieldCodes) {
        return [];
      }
      return [{ ...j, validFieldCodes: [...new Set([...fieldCodes, j.dstKeyFieldCode])] }];
    });

  isDev && console.log('🔗 valid join conditions', validJoinConditions);

  return validJoinConditions;
});
