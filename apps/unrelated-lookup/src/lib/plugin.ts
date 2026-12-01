import { restorePluginConfig as primitiveRestore } from '@konomi-app/kintone-utilities';
import { produce } from 'immer';
import { nanoid } from 'nanoid';
import { lookupEdition } from '#edition';
import type { AnyPluginConfig, PluginCondition, PluginConfig } from '@/schema/plugin-config';
import { LatestPluginConditionSchema } from '@/schema/plugin-config';
import { PLUGIN_ID } from './global';

export const validateCondition = (condition: unknown): PluginCondition => {
  return LatestPluginConditionSchema.parse(condition);
};

/** コピー設定1行分の初期値を返します */
export const getNewCopy = (): PluginCondition['copies'][number] => ({
  from: '',
  to: '',
  disabled: false,
});

export const getNewCondition = (): PluginCondition => ({
  id: nanoid(),
  type: 'single',
  srcAppId: '',
  srcSpaceId: null,
  isSrcAppGuestSpace: false,
  srcField: '',
  dstField: '',
  copies: [getNewCopy()],
  displayFields: [
    {
      id: nanoid(),
      fieldCode: '',
      isLookupField: false,
    },
  ],
  sortCriteria: [{ fieldCode: '', order: 'asc' }],
  enablesCache: true,
  enablesValidation: false,
  autoLookup: true,
  saveAndLookup: false,
  filterMode: 'freeWord',
  filterQuery: '',
  filterConditionType: 'and',
  filterConditions: [
    {
      fieldCode: '',
      operator: 'equal',
      value: {
        type: 'single',
        value: '',
      },
    },
  ],
  isCaseSensitive: false,
  isKatakanaSensitive: false,
  isZenkakuEisujiSensitive: false,
  isHankakuKatakanaSensitive: false,
  dstSubtableFieldCode: '',
  dstInsubtableFieldCode: '',
  insubtableCopies: [{ from: '', to: '', disabled: true }],
  isAutoCompletionEnabled: true,
  dynamicConditions: [
    {
      type: 'include',
      conditionType: 'appField',
      srcAppFieldCode: '',
      dstAppFieldCode: '',
      dstAppInsubtableFieldCode: '',
    },
  ],
  isFailSoftEnabled: true,
  isLookupToggleEnabled: false,
  lookupToggleRules: [
    {
      fieldCode: '',
      operator: 'equal',
      value: '',
    },
  ],
  paginationChunk: lookupEdition.defaultPaginationChunk,
  // 新規作成時のみ既定で有効にする。マイグレーション(case 13)は既存挙動を変えないためfalseのまま
  enablesPersistentCache: true,
});

/**
 * プラグインの設定情報のひな形を返却します
 */
export const createConfig = (): PluginConfig => ({
  version: 14,
  common: {},
  conditions: [getNewCondition()],
});

/**
 * 古いバージョンの設定情報を新しいバージョンに変換します
 * 各バージョンは次のバージョンへの変換処理を持ち、再帰的なアクセスによって最新のバージョンに変換されます
 *
 * @param anyConfig 保存されている設定情報
 * @returns 新しいバージョンの設定情報
 */
export const migrateConfig = (anyConfig: AnyPluginConfig): PluginConfig => {
  const { version } = anyConfig;
  switch (version) {
    case undefined:
    case 1:
      return migrateConfig({
        ...anyConfig,
        version: 2,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          isCaseSensitive: !(condition.ignoresLetterCase ?? true),
          isKatakanaSensitive: !(condition.ignoresKatakana ?? true),
          isZenkakuEisujiSensitive: !(condition.ignoresZenkakuEisuji ?? true),
          isHankakuKatakanaSensitive: !(condition.ignoresHankakuKatakana ?? true),
        })),
      });
    case 2:
      return migrateConfig({
        ...anyConfig,
        version: 3,
        conditions: anyConfig.conditions.map((condition) => ({
          srcSpaceId: null,
          isSrcAppGuestSpace: false,
          ...condition,
        })),
      });
    case 3:
      return migrateConfig({
        common: {},
        ...anyConfig,
        version: 4,
        conditions: anyConfig.conditions.map((condition) => ({
          id: nanoid(),
          ...condition,
        })),
      });
    case 4:
      return migrateConfig({
        ...anyConfig,
        version: 5,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          type: 'single',
          sortCriteria: [{ fieldCode: '', order: 'asc' }],
          displayFields: [
            {
              id: nanoid(),
              fieldCode: condition.srcField,
              isLookupField: true,
            },
            ...condition.sees.map((fieldCode) => ({
              id: nanoid(),
              fieldCode,
              isLookupField: false,
            })),
          ],
        })),
      });
    case 5:
      return migrateConfig({
        version: 6,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          dstSubtableFieldCode: '',
          dstInsubtableFieldCode: '',
          insubtableCopies: [],
        })),
      });
    case 6:
      return migrateConfig({
        version: 7,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          isAutoCompletionEnabled: true,
          dynamicCondition: [
            {
              type: 'include',
              isFuzzySearchEnabled: true,
              sourceFieldCode: '',
              targetFieldCode: '',
            },
          ],
        })),
      });
    case 7:
      return migrateConfig({
        version: 8,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          dynamicConditions: condition.dynamicCondition.map((dynamicCondition) => ({
            ...dynamicCondition,
            srcAppFieldCode: dynamicCondition.sourceFieldCode,
            dstAppFieldCode: dynamicCondition.targetFieldCode,
          })),
        })),
      });
    case 8:
      return migrateConfig({
        version: 9,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          filterMode: 'freeWord',
          filterQuery: condition.query ?? '',
          filterConditionType: 'and',
          filterConditions: [
            {
              fieldCode: '',
              operator: 'equal',
              value: {
                type: 'single',
                value: '',
              },
            },
          ],
          isFailSoftEnabled: true,
        })),
      });
    case 9:
      return migrateConfig({
        version: 10,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          copies: condition.copies.map(({ from, to }) => ({ from, to, disabled: false })),
          insubtableCopies: condition.insubtableCopies.map(({ from, to }) => ({
            from,
            to,
            disabled: false,
          })),
        })),
      });
    case 10:
      return migrateConfig({
        version: 11,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          isLookupToggleEnabled: false,
          lookupToggleRules: [
            {
              fieldCode: '',
              operator: 'equal',
              value: '',
            },
          ],
        })),
      });
    case 11:
      return migrateConfig({
        version: 12,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          dynamicConditions: condition.dynamicConditions.map((dynamicCondition) => ({
            type: dynamicCondition.type,
            conditionType: 'appField',
            srcAppFieldCode: dynamicCondition.srcAppFieldCode,
            dstAppFieldCode: dynamicCondition.dstAppFieldCode,
            dstAppInsubtableFieldCode: '',
          })),
        })),
      });
    case 12:
      return migrateConfig({
        version: 13,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          paginationChunk: lookupEdition.defaultPaginationChunk,
        })),
      });
    case 13:
      return migrateConfig({
        version: 14,
        common: anyConfig.common,
        conditions: anyConfig.conditions.map((condition) => ({
          ...condition,
          // 既存ユーザーはこれまで通りメモリ内キャッシュ(enablesCache)のみとし、
          // IndexedDBへの永続化は新たな挙動のため既定で無効にする
          enablesPersistentCache: false,
        })),
      });
    default:
      return anyConfig;
  }
};

/**
 * プラグイン設定時に残った、不要な設定情報を整理します
 * @param target プラグインの設定情報
 * @returns 整理したプラグインの設定情報
 */
export const cleanse = (target: PluginConfig): PluginConfig => {
  const cleansed = produce(target, (draft) => {
    for (const condition of draft.conditions) {
      condition.copies = condition.copies.filter(({ from, to }) => from && to);
      condition.displayFields = condition.displayFields.filter((field) => !!field.fieldCode);
      condition.sortCriteria = condition.sortCriteria.filter(({ fieldCode }) => !!fieldCode);
    }
  });
  return cleansed;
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
