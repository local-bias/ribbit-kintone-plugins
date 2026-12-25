# `@repo/design-system` AI 実装ガイド

Shadow Root 前提の kintone プラグイン共通 UI パッケージ（100% OSS クリーン・Emotion/MUI/Jotai 非依存）。

## 利用可能コンポーネント（`@repo/design-system`）

| 区分 | コンポーネント | 用途 |
| --- | --- | --- |
| 操作 | `Button`, `IconButton`, `LinkButton`, `FloatingActionButton`, `HeaderActionButton` | Closed Variant API（位置移動なし、色と影のみ）・リンクボタン・業務画面向け右下/左下フローティング起動ボタン・kintoneヘッダー向け48pxアイコン専用ボタン |
| 入力 | `TextField`, `NumberField`, `NullableNumberField`, `ColorField`, `SearchField`, `TextareaField`, `SliderField`, `SelectField`, `Combobox`, `MultiCombobox` | MUI Outlined 風フローティングラベル（前後アドーンメント対応）・ステッパー付き／空欄許容数値入力・スライダー・ツールバー検索入力・検索/チップ付きリッチ選択（Top Layer） |
| kintone 選択 | `AppCombobox`, `FieldCombobox`, `MultiFieldCombobox`, `ViewCombobox`, `MultiViewCombobox`, `SpaceCombobox`, `MultiSpaceCombobox`, `StatusCombobox`, `MultiStatusCombobox`, `ActionCombobox`, `MultiActionCombobox`, `EntityCombobox`, `MultiEntityCombobox`, `FieldConditionInput`, `QueryBuilder` | アプリ・フィールド・一覧・スペース・プロセス管理ステータス/アクション・ユーザー/グループ/組織を 2 段表示するリッチ検索ドロップダウン、フィールド条件入力、およびクエリビルダー |
| 選択 | `Switch`, `SwitchRow`, `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Radio`, `SegmentedControl`, `PresetPicker`, `Tabs` | 状態切替・一括選択と件数表示・単一選択・少数の候補の見比べ・WAI-ARIA 準拠水平タブ |
| 表示 | `Badge`, `Alert`, `EmptyState`, `ProgressBar`, `StepIndicator`, `Skeleton`, `Loader`, `Table` (`TableContainer`/`Table`/`TableHead`/`TableBody`/`TableRow`/`TableHeaderCell`/`TableCell`) | ステータス・空状態・進捗・待機表示・sticky 対応テーブル |
| オーバーレイ | `Dialog` (`Root`/`Header`/`Title`/`Description`/`Body`/`Footer`), `Drawer` (`Root`/`Header`/`Title`/`Description`/`Body`/`Footer`), `ConfirmDialog`, `IframeDialog`, `Popover`, `PopoverMenu`, `ContextMenu`, `Tooltip` | HTML 標準 Top Layer（ポータル不要・サイドドロワー（modal/non-modal・`wide` 60svw×100svh 対応）・ツールチップ・右クリックメニュー／確認／iframe 表示） |
| 通知・復旧 | `ToastViewport`, `rbToast`, `createDesignSystemNotifier`, `PluginErrorBoundary` | Shadow Root 内トースト・エラー復旧 |
| 骨格 | `Stack`, `Inline`, `Card`, `CollapsibleCard`, `SortableList`, `FormSection`, `ConfigShell`, `ConfigSidebar`, `ConfigFooter`, `ConfigBanner` | 画面レイアウト・開閉式ルールカード・D&D並べ替えリスト・設定画面テンプレート |
| マウント | `@repo/design-system/shadow` (`renderShadowConfig`, `renderShadowDesktop`, `mountShadowRoot`) | Emotion 非依存の Shadow Root 描画 |

配色や書式を見比べる場合は `PresetPicker` に見本とラベルを渡す。見本は装飾専用で、操作可能な要素は含めない。個別調整で候補から外れたら `selectedId={null}` とする。
`ColorField` は HEX の入力途中も通知する。色として描画するときは `normalizeHexColor` で検証する。3・4・6・8 桁に対応し、ピッカーで RGB を変えても透明度を保持する。

設定画面の `FormSection` / `Card` / `SwitchRow` は罫線と余白で区切る。`Card` の `elevation` は業務画面でのみ有効。チェックボックスのキーボードフォーカスはアウトラインで示す。

## 絶対禁止事項（6 つ）

1. **生カラー禁止**：`bg-sky-600`, `text-slate-900`, `#xxx` を書かない（`@theme` でデフォルトパレット無効化済み。`--rb-*` セマンティックトークンのみ使用）。
2. **旧 UI / 外部 UI 直接 import 禁止**：採用アプリでは `@mui/*`, `@emotion/*`, `@radix-ui/*` を直接 import しない。
3. **素の `<button>` / `<dialog>` 直書き禁止**：必ず `Button` / `IconButton` / `Dialog` を使う。
4. **`document.body` 操作・`rem` 直接指定禁止**：Top Layer と `px` 基準トークンに委ねる。
5. **`useLayoutEffect` 禁止**：DOM 同期が必要な場合も React 19 の ref cleanup や `useSyncExternalStore` で完結させる。
6. **単位付きの任意値禁止**：`w-[120px]` / `text-[13px]` / `shadow-[0_0_0_3px_...]` を書かない（`src/styles/conventions.test.ts` で検査）。

## 寸法・文字サイズの指定方法

絶対値（px）を持つのは `src/styles/tokens.css` の `--rb-*` だけ。コンポーネントは次のいずれかで指定する。

| 用途 | 書き方 | 例 |
| --- | --- | --- |
| 余白・寸法 | 余白スケール（`--rb-space-unit` = 4px の倍数、0.25 刻み可） | `p-4`（16px）, `h-4.5`（18px）, `py-2.75`（11px） |
| 文字サイズ | `text-2xs` / `xs` / `sm` / `md` / `lg`（`--rb-font-size-*`、Tailwind 既定の `text-xl` 等は無効） | `text-sm` |
| 行の高さ | 単位なしの任意値、または余白スケール | `leading-[1.6]`, `leading-5` |
| 意味のある固定寸法 | `tokens.css` にトークンを追加し `(--rb-*)` で参照 | `w-(--rb-dialog-w-md)`, `top-(--rb-kintone-header-h)` |
| フォーカスリング・影 | `shadow-focus` / `shadow-focus-wide` / `shadow-focus-inset` / `shadow-halo` / `shadow-elev-*` | `focus-visible:shadow-focus` |
| `components.css` 内 | `--spacing(n)` かトークン（px は 1px の罫線のみ） | `padding-right: --spacing(10);` |

## 最小スケルトン

### 設定画面（`src/config/main.tsx` + `src/styles/config.css`）

```css
/* src/styles/config.css */
@import "@repo/design-system/styles.css";
@import "@repo/plugin/design-system/styles.css";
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
