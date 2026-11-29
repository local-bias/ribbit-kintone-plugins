# Ribbit kintone plugins (OSS)

このリポジトリは統合開発モノレポから自動同期される公開 OSS ミラーです（全 33 プラグイン、うち 5 製品はデュアルエディション製品の OSS 版: bridge, gantt, kanban, unrelated-lookup, smart-view）。

## インストールとビルド検証

```bash
pnpm install
pnpm --filter gantt check-types
pnpm --filter gantt build:assets
```

## ライセンス

MIT License（[LICENSE](./LICENSE) を参照）
