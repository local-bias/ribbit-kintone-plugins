import { restorePluginConfig as primitiveRestore } from '@konomi-app/kintone-utilities';

export type RestorePluginConfigResult<TConfig> = {
  config: TConfig;
  error?: Error;
};

export type CreateRestorePluginConfigOptions<TAnyConfig, TConfig> = {
  pluginId: string;
  createConfig: () => TConfig;
  migrateConfig: (config: TAnyConfig) => TConfig;
  debug?: boolean;
  messages?: {
    notFound?: () => string;
    restoreError?: () => string;
    restoreFailed?: () => string;
  };
};

/**
 * プラグイン設定の復元＋マイグレーション＋フォールバック付きエラーハンドリングを行う関数を生成する。
 *
 * 保存済み設定が存在しない場合や復元に失敗した場合でも `createConfig()` によるデフォルト設定を返すことで、
 * アプリケーションがクラッシュせずに起動できるようにする。
 */
export function createRestorePluginConfig<TAnyConfig, TConfig>(
  options: CreateRestorePluginConfigOptions<TAnyConfig, TConfig>
): () => RestorePluginConfigResult<TConfig> {
  const { pluginId, createConfig, migrateConfig, debug, messages } = options;

  return () => {
    try {
      const savedConfig =
        debug === undefined
          ? primitiveRestore<TAnyConfig>(pluginId)
          : primitiveRestore<TAnyConfig>(pluginId, { debug });

      if (!savedConfig) {
        const notFoundMessage =
          messages?.notFound?.() ?? '保存された設定が見つかりません。デフォルト設定を使用します。';
        console.warn(`⚠️ ${notFoundMessage}`);
        return { config: createConfig() };
      }

      const migratedConfig = migrateConfig(savedConfig);
      return { config: migratedConfig };
    } catch (error) {
      const errorMessage =
        messages?.restoreError?.() ?? 'プラグイン設定の復元中にエラーが発生しました';
      console.error(`❌ ${errorMessage}`, error);
      const failedPrefix = messages?.restoreFailed?.() ?? 'プラグイン設定の復元に失敗しました';
      const configError =
        error instanceof Error ? error : new Error(`${failedPrefix}: ${String(error)}`);

      // エラーが発生してもデフォルト設定を返すことでアプリケーションは起動する
      return {
        config: createConfig(),
        error: configError,
      };
    }
  };
}
