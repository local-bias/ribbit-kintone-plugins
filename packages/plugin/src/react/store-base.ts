import { onFileLoad, storePluginConfig } from '@konomi-app/kintone-utilities';
import { handleLoadingEndAtom, handleLoadingStartAtom, usePluginAtoms } from '@repo/jotai';
import { saveAsJson, type TranslationFunction } from '@repo/utils';
import { atom, type Getter, type PrimitiveAtom, type Setter, type WritableAtom } from 'jotai';
import { RESET } from 'jotai/utils';
import type { ChangeEvent, ReactNode, SetStateAction } from 'react';
import invariant from 'tiny-invariant';
import type { PluginConfigNotifier } from './notifier';

/**
 * 複数条件(`conditions`)を持つプラグイン設定情報の最小形です。
 */
export type PluginConfigBase = {
  version: number;
  conditions: ({ id: string } & Record<string, unknown>)[];
};

/**
 * 共通設定(`common`)を持つプラグイン設定情報の最小形です。
 */
export type CommonPluginConfigBase = PluginConfigBase & {
  common: Record<string, unknown>;
};

export type SaveHookContext<Config> = {
  get: Getter;
  set: Setter;
  pluginConfig: Config;
};

export type CreatePluginConfigStoreParamsBase<
  Config extends PluginConfigBase,
  AnyConfig = unknown,
> = {
  /** 保存されている設定情報を復元する関数 */
  restorePluginConfig: () => Config;
  /** 設定情報のひな形を生成する関数 */
  createConfig: () => Config;
  /** 任意のバージョンの設定情報を最新バージョンへ変換する関数 */
  migrateConfig: (anyConfig: AnyConfig) => Config;
  /** 翻訳関数 */
  t: TranslationFunction;
  /** エクスポート時のファイル名に使用するプラグイン名 */
  pluginName: string;
  /** エクスポート時のファイル名（省略時は `${pluginName}-config.json`） */
  exportFileName?: string;
  /** `storePluginConfig`で展開するプロパティ。既定値は`['conditions']` */
  flatProperties?: (keyof Config)[];
  /** 設定保存の直前に実行する任意の非同期フック（プロキシ設定・一覧更新など） */
  beforeSave?: (ctx: SaveHookContext<Config>) => void | Promise<void>;
  /** 設定保存の直後に実行する任意の非同期フック（プロキシ設定保存など） */
  afterSave?: (ctx: SaveHookContext<Config>) => void | Promise<void>;
};

export type StoreActions<Config extends PluginConfigBase> = {
  pluginConfigAtom: PrimitiveAtom<Config>;
  handlePluginConfigResetAtom: WritableAtom<null, [], void>;
  handlePluginConditionDeleteAtom: WritableAtom<null, [], void>;
  updatePluginConfig: WritableAtom<null, [actionComponent?: ReactNode], Promise<void>>;
  importPluginConfigAtom: WritableAtom<null, [event: ChangeEvent<HTMLInputElement>], Promise<void>>;
  exportPluginConfigAtom: WritableAtom<null, [], void>;
};

export type PluginAtomsWithoutCommon<Config extends PluginConfigBase> = {
  pluginConditionsAtom: PrimitiveAtom<Config['conditions']>;
  hasMultipleConditionsAtom: PrimitiveAtom<boolean>;
  conditionsLengthAtom: PrimitiveAtom<number>;
  selectedConditionIdAtom: WritableAtom<
    string | null,
    [typeof RESET | SetStateAction<string | null>],
    void
  >;
  isConditionIdUnselectedAtom: PrimitiveAtom<boolean>;
  selectedConditionAtom: PrimitiveAtom<Config['conditions'][number]>;
  getConditionPropertyAtom: <F extends keyof Config['conditions'][number]>(
    property: F
  ) => PrimitiveAtom<Config['conditions'][number][F]>;
};

export type PluginAtomsWithCommon<Config extends CommonPluginConfigBase> =
  PluginAtomsWithoutCommon<Config> & {
    commonConfigAtom: PrimitiveAtom<Config['common']>;
    getCommonPropertyAtom: <K extends keyof Config['common']>(
      property: K
    ) => WritableAtom<Config['common'][K], [newValue: SetStateAction<Config['common'][K]>], void>;
  };

export function createPluginConfigStoreBase<
  Config extends PluginConfigBase & Partial<{ common: Record<string, unknown> }>,
  AnyConfig = unknown,
>(
  params: CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
    enableCommonCondition?: boolean;
    notifier: PluginConfigNotifier;
  }
) {
  const {
    restorePluginConfig,
    createConfig,
    migrateConfig,
    t,
    pluginName,
    exportFileName = `${pluginName}-config.json`,
    flatProperties = ['conditions'] as (keyof Config)[],
    enableCommonCondition = true,
    notifier,
    beforeSave,
    afterSave,
  } = params;

  const pluginConfigAtom = atom<Config>(restorePluginConfig());

  // usePluginAtoms は名前に "use" が付くが React Hook ではなく純粋な atom 生成ファクトリ
  const createAtoms = usePluginAtoms as (
    configAtom: PrimitiveAtom<Config>,
    options: { enableCommonCondition: boolean }
  ) => PluginAtomsWithoutCommon<Config> &
    Partial<PluginAtomsWithCommon<Config & CommonPluginConfigBase>>;

  const pluginAtoms = createAtoms(pluginConfigAtom, { enableCommonCondition });

  const { pluginConditionsAtom, selectedConditionIdAtom } = pluginAtoms;

  const handlePluginConfigResetAtom = atom(null, (_, set) => {
    set(pluginConfigAtom, createConfig());
    set(selectedConditionIdAtom, RESET);
    notifier.success(t('common.config.toast.reset'));
  });

  const handlePluginConditionDeleteAtom = atom(null, (get, set) => {
    const selectedConditionId = get(selectedConditionIdAtom);
    set(pluginConditionsAtom, (prev) =>
      prev.filter((condition) => condition.id !== selectedConditionId)
    );
    set(selectedConditionIdAtom, RESET);
    notifier.success(t('common.config.toast.onConditionDelete'));
  });

  const updatePluginConfig = atom(null, async (get, set, actionComponent?: ReactNode) => {
    try {
      set(handleLoadingStartAtom);
      if (beforeSave) {
        await beforeSave({ get, set, pluginConfig: get(pluginConfigAtom) });
      }
      const pluginConfig = get(pluginConfigAtom);
      await storePluginConfig(pluginConfig, {
        flatProperties,
        debug: true,
      });
      if (afterSave) {
        await afterSave({ get, set, pluginConfig: get(pluginConfigAtom) });
      }
      notifier.success(t('common.config.toast.save'), {
        action: actionComponent,
        isSave: true,
      });
    } finally {
      set(handleLoadingEndAtom);
    }
  });

  const importPluginConfigAtom = atom(
    null,
    async (_, set, event: ChangeEvent<HTMLInputElement>) => {
      const { files } = event.target;
      if (!files?.length) {
        return;
      }
      try {
        set(handleLoadingStartAtom);
        const [file] = Array.from(files);
        invariant(file, 'ファイルが見つかりませんでした');
        const fileEvent = await onFileLoad(file);
        const text = (fileEvent.target?.result ?? '') as string;
        set(pluginConfigAtom, migrateConfig(JSON.parse(text)));
        set(selectedConditionIdAtom, RESET);
        notifier.success(t('common.config.toast.import'));
      } catch (error) {
        notifier.error(t('common.config.error.import'));
        throw error;
      } finally {
        set(handleLoadingEndAtom);
      }
    }
  );

  const exportPluginConfigAtom = atom(null, (get, set) => {
    try {
      set(handleLoadingStartAtom);
      const pluginConfig = get(pluginConfigAtom);
      saveAsJson(pluginConfig, exportFileName);
      notifier.success(t('common.config.toast.export'));
    } catch (error) {
      notifier.error(t('common.config.error.export'));
      throw error;
    } finally {
      set(handleLoadingEndAtom);
    }
  });

  return {
    pluginConfigAtom,
    handlePluginConfigResetAtom,
    handlePluginConditionDeleteAtom,
    updatePluginConfig,
    importPluginConfigAtom,
    exportPluginConfigAtom,
    ...pluginAtoms,
  };
}
