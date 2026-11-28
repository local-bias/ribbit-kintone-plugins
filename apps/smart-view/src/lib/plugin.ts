import { restorePluginConfig as primitiveRestore } from '@konomi-app/kintone-utilities';
import { nanoid } from 'nanoid';
import {
  type AnyPluginConfig,
  LatestPluginConditionSchema,
  type PluginCondition,
  type PluginConfig,
  type PluginExtractedInput,
  type PluginFormatRule,
  type PluginJoinCondition,
  type PluginViewField,
} from '@/schema/plugin-config';
import { smartViewEdition } from '#edition';
import { PLUGIN_ID } from './global';

export const validatePluginCondition = (condition: unknown): boolean => {
  try {
    const result = LatestPluginConditionSchema.parse(condition);
    return result !== undefined;
  } catch {
    return false;
  }
};

type LegacyFormatRule = Record<string, unknown>;

type LegacyFormatRulesCondition = { formatRules: LegacyFormatRule[] };

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): PluginConfig => ({
  version: 27,
  conditions: [getNewCondition()],
});

/**
 * 古いバージョンの設定情報を新しいバージョンに変換します
 * @param storage 保存されている設定情報
 * @returns 新しいバージョンの設定情報
 * @throws {Error} マイグレーション処理に失敗した場合
 */
export const migrateConfig = (config: AnyPluginConfig): PluginConfig => {
  try {
    const { version } = config;
    switch (version) {
      case undefined:
      case 1: {
        return migrateConfig({
          version: 3,
          conditions: config.conditions.map((condition) => ({
            viewId: condition.viewId,
            viewFields: condition.viewDisplayingFields.map((fieldCode) => ({
              fieldCode,
              width: 0,
            })),
            extractedInputs: [{ type: 'text', fieldCode: '' }],
            isCsvDownloadButtonHidden: !condition.enableCSVExport,
            isEditable: condition.editable ?? true,
            isDeletable: condition.deletable ?? true,
            isSortable: condition.sortable ?? true,
            paginationChunk: condition.paginationChunk ?? smartViewEdition.defaultPaginationChunk,
            isPaginationChunkControlShown: condition.enablesPaginationChunkControl ?? false,
            isCaseSensitive: !(condition.ignoresLetterCase ?? true),
            isKatakanaSensitive: !(condition.ignoresKatakana ?? true),
            isZenkakuEisujiSensitive: !(condition.ignoresZenkakuEisuji ?? true),
            isHankakuKatakanaSensitive: !(condition.ignoresHankakuKatakana ?? true),
            isCursorAPIEnabled: !(condition.disableCursorAPI ?? false),
            isOpenInNewTab: condition.openDetailInNewTab ?? false,
          })),
        });
      }
      case 2: {
        return migrateConfig({
          version: 3,
          conditions: config.conditions.map((condition) => ({
            extractedInputs: [{ type: 'text', fieldCode: '' }],
            ...condition,
          })),
        });
      }
      case 3: {
        return migrateConfig({
          version: 4,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isEditorControlEnabled: false,
            editors: [{ type: 'user', code: '' }],
            isDeleterControlEnabled: false,
            deleters: [{ type: 'user', code: '' }],
          })),
        });
      }
      case 4: {
        return migrateConfig({
          version: 5,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            viewFields: condition.viewFields.map((field) => ({ ...field, isEditable: true })),
          })),
        });
      }
      case 5: {
        return migrateConfig({
          version: 6,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isViewSortConditionEnabled: true,
          })),
        });
      }
      case 6: {
        return migrateConfig({
          version: 7,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            viewType: 'table',
            isViewTypeControlEnabled: false,
          })),
        });
      }
      case 7: {
        return migrateConfig({
          version: 8,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            id: nanoid(),
            viewFields: condition.viewFields.map((field) => ({ ...field, id: nanoid() })),
          })),
        });
      }
      case 8: {
        return migrateConfig({
          version: 9,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            viewFields: condition.viewFields.map((field) => ({ ...field, joinConditionId: null })),
            joinConditions: [getNewJoinCondition()],
          })),
        });
      }
      case 9: {
        return migrateConfig({
          version: 10,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            viewFields: condition.viewFields.map((field) => ({
              ...field,
              displayName: null,
              nowrap: false,
            })),
          })),
        });
      }
      case 10:
        return migrateConfig({ ...config, version: 11 });
      case 11: {
        return migrateConfig({
          version: 12,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isViewFieldsControlEnabled: false,
            isAllFieldsSearchEnabled: false,
            viewFields: condition.viewFields.map((field) => ({
              ...field,
              maxHeight: null,
            })),
          })),
        });
      }
      case 12: {
        return migrateConfig({
          version: 13,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isBulkUpdateEnabled: false,
          })),
        });
      }
      case 13: {
        return migrateConfig({
          version: 14,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isBulkUpdaterControlEnabled: false,
            bulkUpdaters: [{ type: 'user', code: '' }],
          })),
        });
      }
      case 14: {
        return migrateConfig({
          version: 15,
          conditions: config.conditions.map((condition) => {
            const { isCsvDownloadButtonHidden, ...rest } = condition as typeof condition & {
              isCsvDownloadButtonHidden: boolean;
            };
            return {
              ...rest,
              isCsvExportEnabled: !isCsvDownloadButtonHidden,
            };
          }),
        });
      }
      case 15: {
        return migrateConfig({
          version: 16,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            frozenFieldCount: 0,
            formatRules: [],
          })),
        });
      }
      case 16: {
        return migrateConfig({
          version: 17,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            formatRules: (
              condition as typeof condition & LegacyFormatRulesCondition
            ).formatRules.map((rule) => ({
              ...rule,
              dateValueType: 'fixed',
              dateValue: '',
              dateRelativeValue: '0',
              dateRelativeUnit: 'day',
              datePreset: 'today',
            })),
          })),
        });
      }
      case 17: {
        const NO_VALUE_TYPES = new Set(['always', 'empty', 'full']);
        const GENERAL_VALUE_TYPES = new Set([
          'equal',
          'notEqual',
          'greaterOrEqual',
          'greater',
          'lessOrEqual',
          'less',
          'includes',
          'notIncludes',
        ]);
        const DATE_CONDITION_TYPES = new Set([
          'dateEqual',
          'dateNotEqual',
          'dateBefore',
          'dateBeforeOrEqual',
          'dateAfter',
          'dateAfterOrEqual',
        ]);

        return migrateConfig({
          version: 18,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            formatRules: (
              condition as typeof condition & LegacyFormatRulesCondition
            ).formatRules.map((rule) => {
              const {
                conditionType,
                conditionValue,
                dateValueType,
                dateValue,
                dateRelativeValue,
                dateRelativeUnit,
                datePreset,
                ...rest
              } = rule;
              const conditionTypeText = typeof conditionType === 'string' ? conditionType : '';

              let conditionObj: Record<string, unknown>;
              if (NO_VALUE_TYPES.has(conditionTypeText)) {
                conditionObj = { conditionType: conditionTypeText };
              } else if (GENERAL_VALUE_TYPES.has(conditionTypeText)) {
                conditionObj = { conditionType: conditionTypeText, conditionValue };
              } else if (DATE_CONDITION_TYPES.has(conditionTypeText)) {
                conditionObj = {
                  conditionType: conditionTypeText,
                  dateValueType,
                  dateValue,
                  dateRelativeValue,
                  dateRelativeUnit,
                  datePreset,
                };
              } else {
                // selectIncludes, selectNotIncludes
                conditionObj = { conditionType: conditionTypeText, conditionValue };
              }

              return { ...rest, condition: conditionObj };
            }),
          })),
        } as AnyPluginConfig);
      }
      case 18: {
        return migrateConfig({
          version: 19,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            viewFields: condition.viewFields.map((field) => ({
              ...field,
              isEditOnly: false,
            })),
            isInlineCellEditingEnabled: true,
            isCsvDownloaderControlEnabled: false,
            csvDownloaders: [{ type: 'user', code: '' }],
          })),
        });
      }
      case 19: {
        return migrateConfig({
          version: 20,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isHebonSensitive: false,
          })),
        });
      }
      case 20: {
        return migrateConfig({
          version: 21,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            editMode: 'simple',
          })),
        });
      }
      case 21: {
        return migrateConfig({
          version: 22,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isRecordCreateReplaced: false,
          })),
        });
      }
      case 22: {
        return migrateConfig({
          version: 23,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            defaultTableDensity: 'default',
            isTableDensityControlShown: true,
          })),
        });
      }
      case 23: {
        return migrateConfig({
          version: 24,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            extractedInputs: condition.extractedInputs.map((input) => ({
              ...input,
              defaultValueType: 'none',
              defaultStaticValue: '',
              defaultStaticValues: [],
              defaultRelativeAmount: 0,
              defaultRelativeUnit: 'month',
            })),
          })),
        });
      }
      case 24: {
        return migrateConfig({
          version: 25,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isRecordCacheEnabled: false,
          })),
        });
      }
      case 25: {
        return migrateConfig({
          version: 26,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            extractedInputs: condition.extractedInputs.map((input) => ({
              ...input,
              joinConditionId: null,
            })),
          })),
        });
      }
      case 26: {
        return migrateConfig({
          version: 27,
          conditions: config.conditions.map((condition) => ({
            ...condition,
            isHiddenUntilSearched: false,
          })),
        });
      }
      default:
        return config;
    }
  } catch (error) {
    console.error('❌ マイグレーション処理中にエラーが発生しました', error);
    throw new Error(
      `プラグイン設定のマイグレーションに失敗しました: ${
        error instanceof Error ? error.message : String(error)
      }`,
      { cause: error }
    );
  }
};

/**
 * プラグイン設定を復元します
 * エラーが発生した場合は、エラー情報と共にデフォルト設定を返却します
 * @returns {config: PluginConfig, error?: Error} プラグイン設定とエラー情報
 */
export const restorePluginConfig = (): { config: PluginConfig; error?: Error } => {
  try {
    const savedConfig = primitiveRestore<AnyPluginConfig>(PLUGIN_ID);

    if (!savedConfig) {
      console.warn('⚠️ 保存された設定が見つかりません。デフォルト設定を使用します。');
      return { config: createConfig() };
    }

    const migratedConfig = migrateConfig(savedConfig);
    return { config: migratedConfig };
  } catch (error) {
    console.error('❌ プラグイン設定の復元中にエラーが発生しました', error);
    const configError =
      error instanceof Error
        ? error
        : new Error(`プラグイン設定の復元に失敗しました: ${String(error)}`);

    // エラーが発生してもデフォルト設定を返すことでアプリケーションは起動する
    return {
      config: createConfig(),
      error: configError,
    };
  }
};

export const getNewJoinCondition = (): PluginJoinCondition => ({
  id: nanoid(),
  srcKeyFieldCode: '',
  dstAppId: '',
  dstSpaceId: null,
  isDstAppGuestSpace: false,
  dstKeyFieldCode: '',
});

export const getNewExtractedInput = (): PluginExtractedInput => ({
  type: 'text',
  fieldCode: '',
  joinConditionId: null,
  defaultValueType: 'none',
  defaultStaticValue: '',
  defaultStaticValues: [],
  defaultRelativeAmount: 0,
  defaultRelativeUnit: 'month',
});

export const getNewViewField = (): PluginViewField => ({
  id: nanoid(),
  fieldCode: '',
  width: 0,
  isEditable: true,
  isEditOnly: false,
  joinConditionId: null,
  displayName: null,
  nowrap: false,
  maxHeight: null,
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  viewId: '',
  viewFields: [getNewViewField()],
  extractedInputs: [getNewExtractedInput()],
  joinConditions: [getNewJoinCondition()],
  isCsvExportEnabled: true,
  isCsvDownloaderControlEnabled: false,
  csvDownloaders: [{ type: 'user', code: '' }],
  isEditable: true,
  editMode: 'simple',
  isInlineCellEditingEnabled: true,
  isEditorControlEnabled: false,
  editors: [{ type: 'user', code: '' }],
  isDeletable: true,
  isDeleterControlEnabled: false,
  deleters: [{ type: 'user', code: '' }],
  isBulkUpdateEnabled: false,
  isBulkUpdaterControlEnabled: false,
  bulkUpdaters: [{ type: 'user', code: '' }],
  isViewSortConditionEnabled: true,
  isSortable: true,
  paginationChunk: smartViewEdition.defaultPaginationChunk,
  isPaginationChunkControlShown: false,
  isCaseSensitive: false,
  isKatakanaSensitive: false,
  isZenkakuEisujiSensitive: false,
  isHankakuKatakanaSensitive: false,
  isHebonSensitive: false,
  isCursorAPIEnabled: true,
  isOpenInNewTab: false,
  viewType: 'table',
  isViewTypeControlEnabled: false,
  defaultTableDensity: 'default',
  isTableDensityControlShown: true,
  isAllFieldsSearchEnabled: false,
  isViewFieldsControlEnabled: false,
  frozenFieldCount: 0,
  formatRules: [],
  isRecordCreateReplaced: false,
  // 新規作成時のみ既定で有効にする。マイグレーション(case 24)は既存挙動を変えないためfalseのまま
  isRecordCacheEnabled: true,
  isHiddenUntilSearched: false,
});

export const getNewFormatRule = (): PluginFormatRule => ({
  id: nanoid(),
  fieldCode: '',
  condition: { conditionType: 'always' },
  targetType: 'row',
  targetFieldCode: '',
  backgroundColor: '#ffffff',
  fontColor: '#000000',
});

/**
 * 条件付き書式の適用先として使用する特殊な固定値。
 * ファイルアイコン（詳細リンク）列（先頭列）を対象とする。
 */
export const TARGET_FILE_ICON = '__file_icon__';

/**
 * 条件付き書式の適用先として使用する特殊な固定値。
 * 編集・削除アイコン列（最終列）を対象とする。
 */
export const TARGET_EDIT_DELETE_ICON = '__edit_delete_icon__';
