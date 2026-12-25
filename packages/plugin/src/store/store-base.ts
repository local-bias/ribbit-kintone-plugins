import { onFileLoad, storePluginConfig } from '@konomi-app/kintone-utilities';
import { handleLoadingEndAtom, handleLoadingStartAtom, usePluginAtoms } from '@repo/jotai';
import { saveAsJson, type TranslationFunction } from '@repo/utils';
import { atom, type Getter, type PrimitiveAtom, type Setter, type WritableAtom } from 'jotai';
import { RESET } from 'jotai/utils';
import type { ChangeEvent, ReactNode, SetStateAction } from 'react';
import invariant from 'tiny-invariant';
import type { RestorePluginConfigResult } from '../restore-config';
import type { PluginConfigNotifier } from './notifier';

export {
  type CreateCustomViewSyncHookOptions,
  createCustomViewSyncHook,
} from './custom-view';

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
  /** 保存通知のアクションボタン（戻るボタンなど） */
  actionComponent?: ReactNode;
};

export type SaveHookResult = void | {
  /** `true` の場合、保存完了後の既定の成功通知をスキップします（フック側で独自警告を出した場合など） */
  skipSuccessNotification?: boolean;
};

export type CreateSinglePluginConfigStoreParamsBase<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
> = {
  /** 保存されている設定情報を復元する関数（設定本体または `{ config, error }` 形式に対応） */
  restorePluginConfig: () => Config | RestorePluginConfigResult<Config>;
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
  /** `storePluginConfig`で展開するプロパティ。単一設定の既定値は `[]` */
  flatProperties?: (keyof Config)[];
  /** 設定保存の直前に実行する任意の非同期フック（プロキシ設定・一覧更新など） */
  beforeSave?: (ctx: SaveHookContext<Config>) => SaveHookResult | Promise<SaveHookResult>;
  /** 設定保存の直後に実行する任意の非同期フック（プロキシ設定保存・一覧更新など） */
  afterSave?: (ctx: SaveHookContext<Config>) => SaveHookResult | Promise<SaveHookResult>;
  /** エクスポート直前に設定オブジェクトを変換（サニタイズなど）する関数 */
  beforeExport?: (pluginConfig: Config) => Config;
};

export type CreatePluginConfigStoreParamsBase<
  Config extends PluginConfigBase,
  AnyConfig = unknown,
> = CreateSinglePluginConfigStoreParamsBase<Config, AnyConfig> & {
  /** 初期選択およびリセット時の選択タブ（既定: `enableCommonCondition` が `true` なら `'common'`、`false` なら `'first'`） */
  initialSelection?: 'common' | 'first';
};

export type SingleStoreActions<Config extends Record<string, unknown>> = {
  pluginConfigAtom: PrimitiveAtom<Config>;
  /** プラグイン設定の復元時に発生したエラー（エラーがない場合は `null`） */
  configErrorAtom: PrimitiveAtom<Error | null>;
  handlePluginConfigResetAtom: WritableAtom<null, [], void>;
  updatePluginConfig: WritableAtom<null, [actionComponent?: ReactNode], Promise<void>>;
  importPluginConfigAtom: WritableAtom<null, [event: ChangeEvent<HTMLInputElement>], Promise<void>>;
  exportPluginConfigAtom: WritableAtom<null, [], void>;
};

export type StoreActions<Config extends PluginConfigBase> = SingleStoreActions<Config> & {
  handlePluginConditionDeleteAtom: WritableAtom<null, [], void>;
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

const configErrorAtomRegistry = new WeakMap<object, PrimitiveAtom<Error | null>>();

/**
 * 保存アクション atom と対応する復元エラー atom を紐付けます。
 * 共通フッターがアプリ側の個別配線なしでも保存ロック・警告表示を行えるようにするためのレジストリです。
 */
export function registerConfigErrorAtom(
  updateAtom: object,
  configErrorAtom: PrimitiveAtom<Error | null>
): void {
  configErrorAtomRegistry.set(updateAtom, configErrorAtom);
}

/**
 * `registerConfigErrorAtom` で紐付けられた復元エラー atom を取得します。
 */
export function getConfigErrorAtom(updateAtom: object): PrimitiveAtom<Error | null> | undefined {
  return configErrorAtomRegistry.get(updateAtom);
}

const DEFAULT_RESTORE_TITLE = '保存済み設定の復元に失敗しました';
const DEFAULT_RESTORE_SAVE_BLOCKED =
  '保存済み設定の復元に失敗したため、既存設定の上書きを防ぐ目的で保存をロックしています。設定をリセットするか、正常な設定ファイルをインポートしてから保存してください。';

/**
 * 共通翻訳関数からメッセージを取得し、アプリ固有辞書等でキーが未定義（空文字／キー自身）の場合は日本語既定文言へフォールバックします。
 */
export function resolveCommonConfigMessage(
  t: ((key: never) => string) | undefined,
  key: 'common.config.error.restoreTitle' | 'common.config.error.restoreSaveBlocked',
  fallback = key === 'common.config.error.restoreTitle'
    ? DEFAULT_RESTORE_TITLE
    : DEFAULT_RESTORE_SAVE_BLOCKED
): string {
  const translated = t?.(key as never);
  return translated && translated !== key ? translated : fallback;
}

function isRestorePluginConfigResult<Config extends Record<string, unknown>>(
  value: Config | RestorePluginConfigResult<Config>
): value is RestorePluginConfigResult<Config> {
  if (typeof value !== 'object' || value === null || !('config' in value)) {
    return false;
  }
  const keys = Object.keys(value);
  return keys.every((key) => key === 'config' || key === 'error');
}

/**
 * 単一設定（`conditions` 配列を持たない設定オブジェクト）向けの共通ストア生成ベース関数です。
 */
export function createSinglePluginConfigStoreBase<
  Config extends Record<string, unknown>,
  AnyConfig = unknown,
>(
  params: CreateSinglePluginConfigStoreParamsBase<Config, AnyConfig> & {
    notifier: PluginConfigNotifier;
    onAfterReset?: (set: Setter) => void;
    onAfterImport?: (set: Setter) => void;
  }
): SingleStoreActions<Config> {
  const {
    restorePluginConfig,
    createConfig,
    migrateConfig,
    t,
    pluginName,
    exportFileName = `${pluginName}-config.json`,
    flatProperties = [] as (keyof Config)[],
    notifier,
    beforeSave,
    afterSave,
    beforeExport,
    onAfterReset,
    onAfterImport,
  } = params;

  const restored = restorePluginConfig();
  const initialConfig = isRestorePluginConfigResult(restored) ? restored.config : restored;
  const initialError = isRestorePluginConfigResult(restored) ? (restored.error ?? null) : null;

  const pluginConfigAtom = atom<Config>(initialConfig);
  const configErrorAtom = atom<Error | null>(initialError);

  const handlePluginConfigResetAtom = atom(null, (_, set) => {
    set(pluginConfigAtom, createConfig());
    set(configErrorAtom, null);
    onAfterReset?.(set);
    notifier.success(t('common.config.toast.reset'));
  });

  const updatePluginConfig = atom(null, async (get, set, actionComponent?: ReactNode) => {
    if (get(configErrorAtom) !== null) {
      notifier.error(resolveCommonConfigMessage(t, 'common.config.error.restoreSaveBlocked'));
      return;
    }
    try {
      set(handleLoadingStartAtom);
      let skipSuccessNotification = false;
      if (beforeSave) {
        const result = await beforeSave({
          get,
          set,
          pluginConfig: get(pluginConfigAtom),
          actionComponent,
        });
        if (result?.skipSuccessNotification) {
          skipSuccessNotification = true;
        }
      }
      const pluginConfig = get(pluginConfigAtom);
      await storePluginConfig(pluginConfig, {
        flatProperties,
        debug: true,
      });
      if (afterSave) {
        const afterResult = await afterSave({
          get,
          set,
          pluginConfig: get(pluginConfigAtom),
          actionComponent,
        });
        if (afterResult?.skipSuccessNotification) {
          skipSuccessNotification = true;
        }
      }
      if (!skipSuccessNotification) {
        notifier.success(t('common.config.toast.save'), {
          action: actionComponent,
          isSave: true,
        });
      }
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
        set(configErrorAtom, null);
        onAfterImport?.(set);
        notifier.success(t('common.config.toast.import'));
      } catch (error) {
        notifier.error(t('common.config.error.import'));
        throw error;
      } finally {
        event.target.value = '';
        set(handleLoadingEndAtom);
      }
    }
  );

  const exportPluginConfigAtom = atom(null, (get, set) => {
    try {
      set(handleLoadingStartAtom);
      const rawConfig = get(pluginConfigAtom);
      const pluginConfig = beforeExport ? beforeExport(rawConfig) : rawConfig;
      saveAsJson(pluginConfig, exportFileName);
      notifier.success(t('common.config.toast.export'));
    } catch (error) {
      notifier.error(t('common.config.error.export'));
      throw error;
    } finally {
      set(handleLoadingEndAtom);
    }
  });

  registerConfigErrorAtom(updatePluginConfig, configErrorAtom);

  return {
    pluginConfigAtom,
    configErrorAtom,
    handlePluginConfigResetAtom,
    updatePluginConfig,
    importPluginConfigAtom,
    exportPluginConfigAtom,
  };
}

/**
 * 共通設定(`common`)を持たないプラグイン設定向けオーバーロード。
 */
export function createPluginConfigStoreBase<Config extends PluginConfigBase, AnyConfig = unknown>(
  params: CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
    enableCommonCondition: false;
    notifier: PluginConfigNotifier;
  }
): StoreActions<Config> & PluginAtomsWithoutCommon<Config>;

/**
 * 共通設定(`common`)を持つプラグイン設定向けオーバーロード（既定）。
 */
export function createPluginConfigStoreBase<
  Config extends CommonPluginConfigBase,
  AnyConfig = unknown,
>(
  params: CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
    enableCommonCondition?: true;
    notifier: PluginConfigNotifier;
  }
): StoreActions<Config> & PluginAtomsWithCommon<Config>;

export function createPluginConfigStoreBase<
  Config extends PluginConfigBase & Partial<{ common: Record<string, unknown> }>,
  AnyConfig = unknown,
>(
  params: CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
    enableCommonCondition?: boolean;
    notifier: PluginConfigNotifier;
  }
): StoreActions<Config> &
  PluginAtomsWithoutCommon<Config> &
  Partial<PluginAtomsWithCommon<Config & CommonPluginConfigBase>>;

export function createPluginConfigStoreBase<
  Config extends PluginConfigBase & Partial<{ common: Record<string, unknown> }>,
  AnyConfig = unknown,
>(
  params: CreatePluginConfigStoreParamsBase<Config, AnyConfig> & {
    enableCommonCondition?: boolean;
    notifier: PluginConfigNotifier;
  }
  // biome-ignore lint/suspicious/noExplicitAny: オーバーロード実装の戻り値型は呼び出し側オーバーロードで厳密に規定される
): any {
  const {
    flatProperties = ['conditions'] as (keyof Config)[],
    enableCommonCondition = true,
    initialSelection,
    notifier,
    t,
  } = params;

  let resetSelection: ((set: Setter) => void) | undefined;

  const singleActions = createSinglePluginConfigStoreBase<Config, AnyConfig>({
    ...params,
    flatProperties,
    notifier,
    onAfterReset: (set) => resetSelection?.(set),
    onAfterImport: (set) => resetSelection?.(set),
  });

  // usePluginAtoms は名前に "use" が付くが React Hook ではなく純粋な atom 生成ファクトリ
  const createAtoms = usePluginAtoms as (
    configAtom: PrimitiveAtom<Config>,
    options: { enableCommonCondition: boolean; initialSelection?: 'common' | 'first' }
  ) => PluginAtomsWithoutCommon<Config> &
    Partial<PluginAtomsWithCommon<Config & CommonPluginConfigBase>>;

  const pluginAtoms = createAtoms(singleActions.pluginConfigAtom, {
    enableCommonCondition,
    initialSelection,
  });

  const { pluginConditionsAtom, selectedConditionIdAtom } = pluginAtoms;
  resetSelection = (set) => {
    set(selectedConditionIdAtom, RESET);
  };

  const handlePluginConditionDeleteAtom = atom(null, (get, set) => {
    const selectedConditionId = get(selectedConditionIdAtom);
    set(pluginConditionsAtom, (prev) =>
      prev.filter((condition) => condition.id !== selectedConditionId)
    );
    set(selectedConditionIdAtom, RESET);
    notifier.success(t('common.config.toast.onConditionDelete'));
  });

  return {
    ...singleActions,
    handlePluginConditionDeleteAtom,
    ...pluginAtoms,
  };
}
