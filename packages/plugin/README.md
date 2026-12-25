# @repo/plugin

各プラグイン(`apps/*`)で共通利用する設定画面・初期化まわりのボイラープレートを集約したパッケージです。

新規プラグインの設定画面は `@repo/design-system` を採用し、`@repo/plugin/design-system` と `@repo/plugin/store` を利用してください。
`@repo/plugin/react` は旧 MUI デスクトップ UI との互換用途（`PluginThemeProvider` / `createPluginMuiTheme` / `registerPluginDebug`）のみを提供します。

## エクスポート

### `@repo/plugin` (フレームワーク非依存)

| エクスポート | 用途 |
| --- | --- |
| `createPluginEventManager({ pluginName, isProd })` | 共通設定の `KintoneEventManager` を生成 |
| `restorePluginConfig` / `restoreConfig` | プラグイン設定の安全な復元・エラー返却ヘルパー |
| `createAppProvisioner` / `integration` | 関連アプリ作成・プラグイン間連携ヘルパー |

### `@repo/plugin/config`

| エクスポート | 用途 |
| --- | --- |
| `definePluginConfig(options)` | 各アプリの `plugin.config.mjs` を生成（`includeNotoSansFont` 既定値: `true`） |

### `@repo/plugin/store` (UI 非依存の設定ストア基盤)

| エクスポート | 用途 |
| --- | --- |
| `createPluginConfigStoreBase` / `createSinglePluginConfigStoreBase` | 設定情報の復元・保存・インポート・エクスポート用 atom 群を生成 |
| `createCustomViewSyncHook` | カスタム一覧 HTML 同期フックを生成 |
| `PluginConfigNotifier` / `silentConfigNotifier` | 保存・エラー通知アダプタの型および no-op 実装 |

### `@repo/plugin/design-system` (`@repo/design-system` 向け標準 API)

| エクスポート | 用途 |
| --- | --- |
| `DesignSystemConfigApp` | 設定画面シェル（`PluginErrorBoundary` / `ToastViewport` / `ConfigShell` 統合） |
| `createDesignSystemPluginConfigStore` / `createDesignSystemSinglePluginConfigStore` | `rbToast` 通知を配線済みの設定ストアを生成 |
| `createDesignSystemCustomViewSyncHook` | `CB_NO02` 警告トースト付きのカスタム一覧同期フック |
| `DesignSystemConfigFooter` / `DesignSystemConfigSidebar` / `DesignSystemConditionDeleteButton` | 設定画面の標準フッター・サイドバー・削除ボタン |
| `DesignSystemNoConfigNotice` / `DesignSystemVersionNotice` | 未設定時・新バージョン案内 |

サブパス `@repo/plugin/design-system/debug` で設定画面用デバッグツールを提供します。

### `@repo/plugin/react` (MUI デスクトップ互換)

| エクスポート | 用途 |
| --- | --- |
| `<PluginThemeProvider>` | デスクトップ画面の MUI ブランドテーマ Provider |
| `createPluginMuiTheme` | kintone 向け MUI テーマ生成 |

サブパス `@repo/plugin/react/debug` で旧デスクトップ向け `registerPluginDebug` を提供します。

## 実装ガイド

新規プラグイン作成時の具体的な構成・コード例は [create-kintone-plugin](../../.agents/skills/create-kintone-plugin/SKILL.md) と [packages/design-system/AGENTS.md](../design-system/AGENTS.md) を参照してください。
