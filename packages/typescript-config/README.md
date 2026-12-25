# `@repo/typescript-config`

モノレポ全体で共有する tsconfig のプリセット。

| ファイル | 用途 |
| --- | --- |
| `base.json` | Node 向けの共通ベース (`module: NodeNext`)。単体では使わず、`kintone.json` とリポジトリルートの `tsconfig.json` (`scripts/`) の土台になる |
| `kintone.json` | バンドラ (rsbuild) 前提のブラウザ向けプリセット。**アプリと `packages/*` はすべてこれを継承する** |
| `cybozu.d.ts` | `cybozu` グローバル名前空間のアンビエント型定義 |
| `kintone-augment.d.ts` | `@kintone/dts-gen/kintone.d.ts` 未収録の `kintone.app.record` サイドバー API 補完 |

## `kintone.json` の設計方針

- **`rootDir` / `outDir` は絶対に置かない。**
  この 2 つは「その値を宣言した tsconfig ファイルからの相対パス」で解決される。
  共有コンフィグ側に `"rootDir": "./src"` と書くと、`extends` した各アプリでは
  `packages/typescript-config/src` を指してしまい、アプリの全ソースが
  `rootDir` の外だと判定されて TS6059 で型チェックが停止する。
  `noEmit: true` である以上、各パッケージ側にも `outDir` は不要。
- **バンドルは rsbuild (`@repo/k2` の `plugin build`) が行うため、`tsc` は型チェック専用**。
  したがって `noEmit: true` / `declaration: false` とする。
- **`types: ["node"]` を明示する。**
  TypeScript 6.0 で `types` 未指定時に `node_modules/@types/*` を自動で読み込む挙動が廃止され、
  既定値が `[]` になった (以前と同じ挙動に戻すには `"types": ["*"]`)。
  各プラグインは rsbuild が注入する `process.env.NODE_ENV` を参照するため `node` が必要。
- **`typeRoots` は指定しない。**
  既定では tsconfig の位置から祖先ディレクトリの `node_modules/@types` を順に探索する。
  `typeRoots` を書くとこの探索が完全に置き換わるため、ワークスペースルートの
  `@types/node` に依存しているパッケージが TS2688 (`Cannot find type definition file for 'node'`)
  で即座に失敗する。加えて `types: ["node"]` を明示している以上、
  `src/types` を `typeRoots` に足しても `.d.ts` は自動読み込みされない
  (`src/types/*.d.ts` は `include` の `src/**/*.ts` で通常どおりプログラムに入る)。
- **TypeScript 6.0 で非推奨になったオプションは使わない**
  (`baseUrl` / `moduleResolution: node`(=`node10`) / `classic` / `target: ES5` /
  `module: none|amd|umd|system` / `outFile` / `downlevelIteration` /
  `esModuleInterop: false` / `allowSyntheticDefaultImports: false` / `alwaysStrict: false`)。
  `paths` は `baseUrl` なしで tsconfig の位置からの相対解決になるため、`baseUrl` は不要。
  `baseUrl` を書くと TS5101 (`deprecated and will stop functioning in TypeScript 7.0`) で失敗する。

## アプリ側 `tsconfig.json` のテンプレート

```jsonc
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "@repo/typescript-config/kintone.json",
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  },
  "files": [
    "./node_modules/@kintone/dts-gen/kintone.d.ts",
    "./node_modules/@repo/k2/types.d.ts"
  ],
  "include": [
    "src/**/*.ts",
    "src/**/*.tsx",
    "plugin.config.mjs",
    "vitest.config.mts",
    "vitest.setup.ts"
  ],
  "exclude": ["node_modules", "dist", ".plugin"]
}
```

- `plugin.config.mjs` は `import config from '@/../plugin.config.mjs'` の形で参照する。
  bare specifier (`from 'plugin.config.mjs'`) は `paths` にも `node_modules` にも
  解決先がないため TS2307 になる。
- ルート直下の `vitest.config.mts` / `vitest.setup.ts` も `include` に入れる。
  入れないとこれらのファイルだけ型チェックの対象外になる。
- `cybozu` グローバルを参照するアプリのみ、`files` に
  `"./node_modules/@repo/typescript-config/cybozu.d.ts"` を追加する
  (アプリ側 `src/types/cybozu.d.ts` で独自に宣言している場合は不要。二重宣言になる)。

## パッケージ側 `tsconfig.json` のテンプレート

```jsonc
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "@repo/typescript-config/kintone.json",
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

`packages/*` はビルド成果物ではなく `exports` からソース (`./src/index.ts`) を
そのまま公開し、利用側のバンドラが解決する。したがって Node 解決 (`base.json`) ではなく
バンドラ解決の `kintone.json` を継承する。

## 型チェックの実行

各パッケージの `check-types` スクリプト (`tsc --noEmit`) で行い、
リポジトリルートから `pnpm check-types` で一括実行する。

```bash
pnpm check-types   # = turbo run check-types check-types:root
```

`check-types:root` はルートの `tsconfig.json` (対象は `scripts/**/*.ts`) を検査する
turbo のルートタスク (`//#check-types:root`)。

**新しくパッケージを追加したら、`package.json` に `check-types` スクリプトと
`typescript` の devDependency を必ず入れること。** どちらかが欠けていると
turbo がそのパッケージを黙ってスキップし、型チェックが一切走らない状態になる。
