# AGENTS.md

このプロジェクトは、ブラウザ向けにビルドされた後、kintone カスタマイズとして kintone のウェブページに `script` タグで読み込まれます。

## CSS

- 既存の kintone スタイルと衝突する可能性を考慮する。

## React

- 状態管理は Jotai（`@repo/jotai`）を使用する。パフォーマンス最適化のため、atom 内で定義できるロジックはできる限り atom 内で完結させる。また、atom を細分化して、必要な部分だけが再レンダリングされるようにする。
- props によるバケツリレーを避け、各コンポーネントが必要な atom を直接使用するようにする。
- React コンポーネントはできる限り細分化し、必要な部分だけが再レンダリングされるようにする。
- `useLayoutEffect` の使用は禁止。`useEffect` も非推奨で、可能な限り Jotai の atom 派生で完結させる。

## コマンド

```bash
pnpm install
pnpm release:audit
pnpm release:build --app apps/gantt --edition oss
```
