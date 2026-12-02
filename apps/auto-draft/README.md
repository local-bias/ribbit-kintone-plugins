# 自動下書き保存プラグイン

入力途中のレコードをブラウザ（IndexedDB）に自動保存し、タブ終了やセッション切れ時にも復元できるプラグインです。

## 開発コマンド

```bash
# ローカル開発サーバー起動
pnpm --filter auto-draft dev

# 開発テナントへアップロード
pnpm --filter auto-draft dev:upload

# 型チェック・テスト・ビルド
pnpm --filter auto-draft check-types
pnpm --filter auto-draft test
pnpm --filter auto-draft build
```
