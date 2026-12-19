# AI-OCR自動入力プラグイン (`ai-ocr`)

画像（PNG / JPEG / WebP / GIF）や PDF ファイルを AI-OCR（Vision 対応生成 AI）で読み取り、指定したフィールドまたは AI が自動判定したフィールドへ値を入力する kintone OSS プラグインです。

## 主な機能

- **2 つの抽出モード（プラグイン設定で切替可能）**
  - **自動マッピングモード**: アプリのフォームスキーマ（フィールド名・型・選択肢・サブテーブル）を AI へ渡し、文書から該当するフィールドへ自動で割り当て
  - **指定フィールド抽出モード**: 対象フィールドやサブテーブル列を明示指定し、項目ごとの抽出ヒントを付与して高精度に抽出
- **作成・編集画面 / 詳細画面 / モバイル画面に対応**
  - 作成・編集画面: 専用ドロップゾーン／ヘッダーボタンからファイルを投入し、フォームへ即座に反映（レコード保存成功後に元のファイルを指定の添付ファイルフィールドへ自動添付するオプション付き）
  - 詳細画面: 既にレコードに添付されている画像・PDF から AI-OCR を実行し、REST API でレコードを更新
- **安全な反映フロー**
  - プレビュー確認ダイアログで項目単位のチェック選択・現在値との比較が可能（即時反映への切替可）
  - 既存値保護（空欄のみ埋める / 常に上書き）およびサブテーブル反映方針（置換 / 末尾追加）に対応
- **マルチ AI プロバイダー & 安全な API キー管理**
  - OpenAI / Anthropic / Google / Azure OpenAI / OpenRouter / OpenAI 互換カスタム API に対応（`apps/ai-customize` と同等の Proxy ベース API キー保護＋接続・Vision 疎通テスト付き）
  - **kintone AI (`kintone.ai.generateText`) 将来対応準備済み**: 現在は kintone JavaScript API 側がテキスト入力のみ対応のため無効化しています。将来マルチモーダル入力に対応した際は `src/lib/ai/kintone-model.ts` の `formatKintoneUserMessage` を公式仕様に合わせて更新し、`src/lib/ai/kintone-settings.ts` の `KINTONE_AI_VISION_SUPPORTED` を `true` に変更するだけで有効化できます。

## 開発コマンド

```bash
pnpm --filter ai-ocr check-types
pnpm --filter ai-ocr test
pnpm --filter ai-ocr build
pnpm --filter ai-ocr dev
pnpm --filter ai-ocr dev:upload
pnpm --filter ai-ocr standalone
```
