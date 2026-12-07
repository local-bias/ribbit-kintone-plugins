# `@repo/design-system` AI 実装ガイド

Shadow Root 前提の kintone プラグイン共通 UI パッケージ（100% OSS クリーン・Emotion/MUI/Jotai 非依存）。

## 利用可能コンポーネント（`@repo/design-system`）

| 区分 | コンポーネント | 用途 |
| --- | --- | --- |
| 操作 | `Button`, `IconButton` | Closed Variant API（位置移動なし、色と影のみ） |
| 入力 | `TextField`, `TextareaField`, `SelectField`, `Combobox`, `MultiCombobox` | MUI Outlined 風フローティングラベル・検索/チップ付きリッチ選択（Top Layer） |
| 選択 | `Switch`, `SwitchRow`, `Checkbox`, `RadioGroup`, `Radio` | 状態切替・複数/単一選択 |
| 表示 | `Badge`, `Alert`, `ProgressBar`, `StepIndicator`, `Skeleton`, `Loader` | ステータス・進捗・待機表示 |
| オーバーレイ | `Dialog` (`Root`/`Header`/`Title`/`Description`/`Body`/`Footer`), `PopoverMenu` | HTML 標準 Top Layer（ポータル不要） |
| 通知・復旧 | `ToastViewport`, `rbToast`, `createDesignSystemNotifier`, `PluginErrorBoundary` | Shadow Root 内トースト・エラー復旧 |
| 骨格 | `Stack`, `Inline`, `Card`, `FormSection`, `ConfigShell`, `ConfigSidebar`, `ConfigFooter`, `ConfigBanner` | 画面レイアウト・設定画面テンプレート |
| マウント | `@repo/design-system/shadow` (`renderShadowConfig`, `renderShadowDesktop`, `mountShadowRoot`) | Emotion 非依存の Shadow Root 描画 |

## 絶対禁止事項（5 つ）

1. **生カラー禁止**：`bg-sky-600`, `text-slate-900`, `#xxx` を書かない（`@theme` でデフォルトパレット無効化済み。`--rb-*` セマンティックトークンのみ使用）。
2. **旧 UI / 外部 UI 直接 import 禁止**：採用アプリでは `@mui/*`, `@emotion/*`, `@radix-ui/*` を直接 import しない。
3. **素の `<button>` / `<dialog>` 直書き禁止**：必ず `Button` / `IconButton` / `Dialog` を使う。
4. **`document.body` 操作・`rem` 直接指定禁止**：Top Layer と `px` 基準トークンに委ねる。
5. **`useLayoutEffect` 禁止**：DOM 同期が必要な場合も React 19 の ref cleanup や `useSyncExternalStore` で完結させる。

## 最小スケルトン

### 設定画面（`src/config/main.tsx` + `src/styles/config.css`）

```css
/* src/styles/config.css */
@import "@repo/design-system/styles.css";
@source "../config/**/*.{ts,tsx}";
```

```tsx
// src/config/main.tsx
import { renderShadowConfig } from '@repo/design-system/shadow';
import configCss from '../styles/config.css?inline';
renderShadowConfig(<App />, { key: PLUGIN_ID, css: configCss });
```

### デスクトップ画面（`src/desktop/event.tsx`）

```tsx
import { lazyStyleSheet, renderShadowDesktop } from '@repo/design-system/shadow';
import desktopCss from '@/styles/desktop.css?inline';
const getSheet = lazyStyleSheet(desktopCss);
renderShadowDesktop(<DesktopApp />, { container: headerSpace, key: PLUGIN_ID, styleSheets: [getSheet()], inlineHost: true });
```
