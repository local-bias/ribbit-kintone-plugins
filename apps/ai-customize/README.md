# AIカスタマイズプラグイン（開発中）

kintone のアセット管理アプリで管理する JavaScript・CSS カスタマイズを、カスタマイズごとの権限つきで対象アプリに適用するプラグインです。

## 制約・例外

- 実装計画・残タスクは [docs/10-implementation-plan.md](./docs/10-implementation-plan.md) を参照。
- URL に `?ai-customize=off` を付けるとセーフモードとなり、全カスタマイズを停止して起動できる。
- ブラウザコンソールのエラーログには `[ai-customize]` 接頭辞を付与する。
