import { nanoid } from 'nanoid';
import {
  type AnyPluginConfig,
  LatestPluginConditionSchema,
  type MultiplePresetDisplayMode,
  type PluginCondition,
  type PluginConfig,
  type PluginConfigV0,
  type SheetSplitDateUnit,
  type SheetSplitMultiValueMode,
  type SheetSplitSortOrder,
} from '@/schema/plugin-config';

const DEFAULT_DISPLAY_MODE: MultiplePresetDisplayMode = 'dropdown';
const DEFAULT_SHEET_SPLIT_DATE_UNIT: SheetSplitDateUnit = 'yearMonth';
const DEFAULT_SHEET_SPLIT_MULTI_VALUE_MODE: SheetSplitMultiValueMode = 'split';
const DEFAULT_SHEET_SPLIT_SORT_ORDER: SheetSplitSortOrder = 'asc';
export const DEFAULT_SHEET_SPLIT_EMPTY_LABEL = '未設定';

const normalizeDisplayMode = (mode: unknown): MultiplePresetDisplayMode => {
  return mode === 'buttons' || mode === 'dropdown' ? mode : DEFAULT_DISPLAY_MODE;
};

const normalizeSheetSplitDateUnit = (unit: unknown): SheetSplitDateUnit => {
  return unit === 'yearMonth' || unit === 'year' || unit === 'date'
    ? unit
    : DEFAULT_SHEET_SPLIT_DATE_UNIT;
};

const normalizeSheetSplitMultiValueMode = (mode: unknown): SheetSplitMultiValueMode => {
  return mode === 'split' || mode === 'join' ? mode : DEFAULT_SHEET_SPLIT_MULTI_VALUE_MODE;
};

const normalizeSheetSplitSortOrder = (order: unknown): SheetSplitSortOrder => {
  return order === 'asc' || order === 'desc' || order === 'appearance'
    ? order
    : DEFAULT_SHEET_SPLIT_SORT_ORDER;
};

const normalizeTargetFields = (targetFields: unknown): { id: string; fieldCode: string }[] => {
  if (!Array.isArray(targetFields)) {
    return [];
  }
  return targetFields
    .map((field) => {
      if (typeof field === 'string') {
        return { id: nanoid(), fieldCode: field };
      }
      if (field && typeof field === 'object' && 'fieldCode' in field) {
        const record = field as { id?: unknown; fieldCode?: unknown };
        return {
          id: typeof record.id === 'string' && record.id ? record.id : nanoid(),
          fieldCode: typeof record.fieldCode === 'string' ? record.fieldCode : '',
        };
      }
      return null;
    })
    .filter((item): item is { id: string; fieldCode: string } => item !== null);
};

/**
 * プラグインの設定情報が、最新の設定情報の形式に準拠しているか検証します
 */
export const isPluginConditionMet = (condition: unknown): boolean => {
  return LatestPluginConditionSchema.safeParse(condition).success;
};

/**
 * プラグインの設定情報が、プラグインの利用条件を満たしているか検証します
 */
export const isUsagePluginConditionMet = () => {
  return true;
};

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  label: '',
  allFields: false,
  allRecords: false,
  union: false,
  fileNameTemplate: '{appName}_{date}_{time}',
  sheetName: '{appName}',
  dateAsExcel: false,
  targetViewsEnabled: false,
  targetViews: [],
  targetFieldsEnabled: false,
  targetFields: [],
  sheetSplitEnabled: false,
  sheetSplitFieldCode: '',
  sheetSplitDateUnit: DEFAULT_SHEET_SPLIT_DATE_UNIT,
  sheetSplitMultiValueMode: DEFAULT_SHEET_SPLIT_MULTI_VALUE_MODE,
  sheetSplitSortOrder: DEFAULT_SHEET_SPLIT_SORT_ORDER,
  sheetSplitEmptyLabel: DEFAULT_SHEET_SPLIT_EMPTY_LABEL,
  sheetSplitIncludeAllSheet: false,
});

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): PluginConfig => ({
  version: 3,
  common: {
    multiplePresetDisplayMode: DEFAULT_DISPLAY_MODE,
  },
  conditions: [getNewCondition()],
});

const normalizeStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
};

const normalizeCondition = (raw: unknown): PluginCondition => {
  const defaults = getNewCondition();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const c = raw as Record<string, unknown>;
  return {
    id: typeof c.id === 'string' && c.id ? c.id : defaults.id,
    label: typeof c.label === 'string' ? c.label : defaults.label,
    allFields: typeof c.allFields === 'boolean' ? c.allFields : defaults.allFields,
    allRecords: typeof c.allRecords === 'boolean' ? c.allRecords : defaults.allRecords,
    union: typeof c.union === 'boolean' ? c.union : defaults.union,
    fileNameTemplate:
      typeof c.fileNameTemplate === 'string' ? c.fileNameTemplate : defaults.fileNameTemplate,
    sheetName: typeof c.sheetName === 'string' ? c.sheetName : defaults.sheetName,
    dateAsExcel: typeof c.dateAsExcel === 'boolean' ? c.dateAsExcel : defaults.dateAsExcel,
    targetViewsEnabled:
      typeof c.targetViewsEnabled === 'boolean'
        ? c.targetViewsEnabled
        : defaults.targetViewsEnabled,
    targetViews: normalizeStringArray(c.targetViews),
    targetFieldsEnabled:
      typeof c.targetFieldsEnabled === 'boolean'
        ? c.targetFieldsEnabled
        : defaults.targetFieldsEnabled,
    targetFields: normalizeTargetFields(c.targetFields),
    sheetSplitEnabled:
      typeof c.sheetSplitEnabled === 'boolean' ? c.sheetSplitEnabled : defaults.sheetSplitEnabled,
    sheetSplitFieldCode:
      typeof c.sheetSplitFieldCode === 'string'
        ? c.sheetSplitFieldCode
        : defaults.sheetSplitFieldCode,
    sheetSplitDateUnit: normalizeSheetSplitDateUnit(c.sheetSplitDateUnit),
    sheetSplitMultiValueMode: normalizeSheetSplitMultiValueMode(c.sheetSplitMultiValueMode),
    sheetSplitSortOrder: normalizeSheetSplitSortOrder(c.sheetSplitSortOrder),
    sheetSplitEmptyLabel:
      typeof c.sheetSplitEmptyLabel === 'string'
        ? c.sheetSplitEmptyLabel
        : defaults.sheetSplitEmptyLabel,
    sheetSplitIncludeAllSheet:
      typeof c.sheetSplitIncludeAllSheet === 'boolean'
        ? c.sheetSplitIncludeAllSheet
        : defaults.sheetSplitIncludeAllSheet,
  };
};

/**
 * 古いバージョンの設定情報を新しいバージョンに変換します
 * 各バージョンは次のバージョンへの変換処理を持ち、再帰的なアクセスによって最新のバージョンに変換されます
 */
export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  const { version } = anyConfig;
  switch (version) {
    case undefined: {
      // v0 (バージョンなし) から v1 へのマイグレーション
      const v0 = anyConfig as unknown as PluginConfigV0;
      const base = getNewCondition();
      return migrateConfig({
        version: 1,
        common: {},
        conditions: [
          {
            id: base.id,
            allRecords: v0.allRecords ?? false,
            allFields: v0.allFields ?? false,
            union: v0.union ?? false,
            fileNameTemplate: v0.fileNameTemplate ?? '{appName}_{date}_{time}',
            sheetName: v0.sheetName ?? '{appName}',
            dateAsExcel: v0.dateAsExcel ?? false,
            targetViewsEnabled: false,
            targetViews: [],
            targetFieldsEnabled: false,
            targetFields: [],
          },
        ],
      });
    }
    case 1: {
      return migrateConfig({
        version: 2,
        common: {
          multiplePresetDisplayMode: DEFAULT_DISPLAY_MODE,
        },
        conditions: Array.isArray(anyConfig.conditions)
          ? anyConfig.conditions.map((condition) => normalizeCondition({ ...condition, label: '' }))
          : [],
      });
    }
    case 2: {
      return migrateConfig({
        version: 3,
        common: {
          multiplePresetDisplayMode: normalizeDisplayMode(
            anyConfig.common?.multiplePresetDisplayMode
          ),
        },
        conditions: Array.isArray(anyConfig.conditions)
          ? anyConfig.conditions.map((condition) => normalizeCondition(condition))
          : [],
      });
    }
    default: {
      // `default` (v3 および将来のバージョンを含む) -> `config.js`と`desktop.js`のバージョンが一致していない場合に通る可能性があるため必要
      const config = anyConfig as PluginConfig;
      return {
        ...config,
        version: 3,
        common: {
          ...config.common,
          multiplePresetDisplayMode: normalizeDisplayMode(config.common?.multiplePresetDisplayMode),
        },
        conditions: Array.isArray(config.conditions)
          ? config.conditions.map((condition) => normalizeCondition(condition))
          : [],
      };
    }
  }
};

export const getConditionField = <T extends keyof PluginCondition>(
  storage: PluginConfig,
  props: {
    conditionIndex: number;
    key: T;
    defaultValue: NonNullable<PluginCondition[T]>;
  }
): NonNullable<PluginCondition[T]> => {
  const { conditionIndex, key, defaultValue } = props;
  if (!storage.conditions[conditionIndex]) {
    return defaultValue;
  }
  return storage.conditions[conditionIndex][key] ?? defaultValue;
};
