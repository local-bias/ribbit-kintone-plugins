# Googleドライブ連携プラグイン

kintone のレコードごとに Google ドライブ上のフォルダを自動作成し、レコード画面でファイル一覧表示・アップロード・プレビューを行うバックエンドレス構成のプラグインです。

## 制約・例外

- OAuth リダイレクト URI は `https://kintone-plugin.konomi.app/gdrive-connect/oauth-callback.html` 固定。
- Google OAuth「ウェブアプリケーション」クライアントの仕様上、PKCE 併用時もトークン交換に `client_secret` が必須のため、プラグイン設定へ保存する既知のトレードオフがある（kintone 管理者から参照可能）。
- `refresh_token` はブラウザの `localStorage` に保存する（Google Cloud Console の OAuth 同意画面が「テスト」ステータスの場合は 7 日で失効）。
- ファイルプレビューは OAuth 連携アカウントではなく、ブラウザにログイン中の Google アカウントの Cookie セッションに依存する。
