# シークレットプロキシプラグイン（Secret Proxy Plugin）

kintone の JavaScript カスタマイズから外部 API を呼び出す際に、API キーや認証トークンなどのシークレットをカスタマイズコードに記述せず、`window.ribbitSecretProxy` 経由で `kintone.plugin.app.proxy` を呼び出すための開発者向けプラグインです。

PC・モバイルの両画面に対応しています。

## 主な特徴

- **シークレットのサーバー側保存**: 認証ヘッダー（`headers`）および秘匿パラメータ（`data`）は `kintone.plugin.app.setProxyConfig` により kintone サーバー側へ保存されます。一般利用者の画面上の通常設定（`getConfig`）、`listProfiles()`、設定エクスポート JSON、およびブラウザのネットワーク通信ログにはシークレットの値が含まれません。
- **エンドポイント許可リスト（誤呼び出し防止）**: 設定画面で登録・有効化した URL（オリジン一致＋パスセグメント前方一致、`https://` のみ）および HTTP メソッドに一致するリクエストのみを受け付けます。同一 HTTP メソッドで URL 前方一致が競合するプロファイルの共存はシークレット混在防止のため禁止されます。
- **公開 API オブジェクトの保護**: `window.ribbitSecretProxy` は `Object.freeze` および読み取り専用・再定義不可プロパティとして公開され、公開 API オブジェクト自体の改ざん・差し替えを抑止します。
- **複数スタイル対応のグローバル API**:
  - `request(profileKey, init)` — プロファイルキー指定（ベース URL をカスタマイズ JS に書かずに呼び出し可能）
  - `fetch(input, init)` — Fetch API 互換（`Response` を返却）
  - `proxy(url, method, headers, data)` — `kintone.plugin.app.proxy` 互換（`[body, status, headers]` を返却）
  - `upload(url, method, headers, data)` — `kintone.plugin.app.proxy.upload` 互換（`POST` / `PUT` のバイナリ送信）
  - `listProfiles()` / `hasProfile(profileKey)` — 有効なプロファイルのメタデータ参照（シークレット値は非公開）

## セキュリティモデルと保証範囲

kintone 公式の[秘密情報の取り扱いガイド](https://kintone.dev/en/plugins/development-guide/how-to-handle-sensitive-information/)に基づき、本プラグインの保護範囲と前提条件は以下の通りです。

- **アプリ管理者（プラグイン設定画面）**: kintone の仕様上、アプリ管理者はプラグイン設定画面上で `kintone.plugin.app.getProxyConfig` を通じて保存済みのシークレット値へアクセスできます。本プラグインは設定画面の UI 状態に実値を保持しませんが、管理者からの秘匿を保証するものではありません。
- **一般利用者・カスタマイズ JS**: シークレット値は kintone サーバー側で外部 API リクエストへ付与されるため、通常設定（`getConfig`）・エクスポート JSON・`listProfiles()`・ブラウザの開発者ツール上の通信内容には含まれません。
- **外部 API の実行権限と最小権限の原則**: 本プラグインを有効化したアプリの利用者は、ブラウザ上で `window.ribbitSecretProxy` を経由して許可済みエンドポイントへリクエストを実行できます。したがって、登録する API キーやトークンには**必要最小限の権限（スコープ・レート制限・参照専用等）**を付与してください。
- **クライアント側ホワイトリストと `Object.freeze` の位置づけ**: `window.ribbitSecretProxy` 側の URL・メソッド検証は誤呼び出し防止やプロファイル間のシークレット混在防止のためのガードであり、強制的なアクセス制御ではありません。`Object.freeze` / `Object.defineProperty` が保護するのは公開 API オブジェクト自体の改ざんであり、同一ページ上のスクリプトからの API 呼び出し自体を制限するものではありません。
- **URL 自体に秘密情報を含むサービスは非対応**: 登録したベース URL は通常設定・`listProfiles()`・設定エクスポート JSON・呼び出しサンプルに含まれるため公開情報として扱われます。Slack Incoming Webhook、Discord Webhook、Microsoft Teams Incoming Webhook、Telegram Bot API のように URL パス自体に認証トークンが含まれるサービスは登録できません（ヘッダーまたはパラメータで認証する API を利用してください）。
- **同一 HTTP メソッドでの URL 前方一致競合の禁止**: kintone のプロキシ仕様では、URL が前方一致する複数の設定が存在する場合に異なるキーが併用され得ます。別プロファイルのシークレット混在を防ぐため、同一 HTTP メソッドで一方が他方の文字列前方一致となる URL（例: `/v1` と `/v1/reports`、`/v1` と `/v10`）の共存を禁止し、既存設定で競合を検出した場合も通信を拒否します。
- **`AbortSignal` の挙動範囲**: 通信開始前（`Request` ボディ読み取り中を含む）にキャンセルされた場合はプロキシ通信を開始せず `ABORTED` を返します。一方、kintone サーバーへのプロキシ通信が開始された後にキャンセルされた場合、呼び出し元の Promise は `ABORTED` で中断されますが、外部 API 側で進行中の処理自体の停止は保証できません。

## グローバル API リファレンス (`window.ribbitSecretProxy`)

### 1. プロファイルキーで呼び出す（推奨）

```js
const res = await window.ribbitSecretProxy.request('openai', {
  path: '/chat/completions',
  method: 'POST',
  body: {
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: 'こんにちは' }],
  },
});

if (!res.ok) {
  throw new Error(`HTTP ${res.status}`);
}
const data = await res.json();
```

- `body` にプレーンオブジェクトを渡した場合、`POST` / `PUT` では自動的に `Content-Type: application/json` が付与されます（明示的にヘッダーを指定した場合はそちらが優先されます）。秘匿パラメータ（`setProxyConfig` の `data`）が未設定の場合は自動で `JSON.stringify` され、設定されている場合は kintone サーバー側でマージできるようオブジェクトのまま渡されます。
- **秘匿パラメータ（`data`）利用時の制約**: kintone 公式仕様上、`POST` / `PUT` で秘匿パラメータが付与されるのはリクエストボディがプレーンオブジェクトの場合のみです。秘匿パラメータを持つプロファイルへの `POST` / `PUT` で文字列や `URLSearchParams` のボディを指定した場合は、シークレット未付与のまま通信されるのを防ぐため `INVALID_ARGUMENT` エラーで拒否されます。
- `query` オプションでクエリパラメータをオブジェクトまたは `URLSearchParams` で追加できます。
- `method` を省略した場合、そのプロファイルで許可されたメソッドが 1 つならそれを自動選択します。

### 2. Fetch API 互換で呼び出す

```js
const res = await window.ribbitSecretProxy.fetch('https://api.example.com/v1/items?limit=10', {
  method: 'GET',
  headers: { Accept: 'application/json' },
});
const items = await res.json();
```

> **注意**: 秘匿パラメータ（`setProxyConfig` の `data`）を設定したプロファイルに対するボディ付きの `POST` / `PUT` では、`fetch()` の文字列ボディに秘匿パラメータを付与できないため `INVALID_ARGUMENT` エラーとなります。この場合は `request()` または `proxy()` でプレーンオブジェクトのボディを指定してください。

### 3. `kintone.plugin.app.proxy` 互換で呼び出す

```js
const [body, status, headers] = await window.ribbitSecretProxy.proxy(
  'https://api.example.com/v1/items',
  'POST',
  { 'Content-Type': 'application/json' },
  JSON.stringify({ name: 'test' })
);
```

※秘匿パラメータを設定したプロファイルの `POST` / `PUT` では、第 4 引数 `data` にプレーンオブジェクト（例: `{ name: 'test' }`）を渡してください。

### 4. バイナリファイルをアップロードする（`POST` / `PUT`）

```js
const [body, status, headers] = await window.ribbitSecretProxy.upload(
  'https://api.example.com/v1/files',
  'POST',
  { 'Content-Type': 'application/pdf' },
  { format: 'RAW', value: pdfBlob }
);
```

※kintone の `kintone.plugin.app.proxy.upload` 仕様により、バイナリアップロード時に自動付与されるのは秘匿ヘッダー（`headers`）のみです。

### 5. 読み込み順への対応

通常、kintone イベントハンドラ（`app.record.index.show` / `mobile.app.record.detail.show` 等）内ではそのまま `window.ribbitSecretProxy` を利用できます。スクリプト読み込み直後に待機したい場合は `ribbit-secret-proxy:ready` イベントを利用できます。

```js
function onReady() {
  console.log(window.ribbitSecretProxy.listProfiles());
}

if (window.ribbitSecretProxy) {
  onReady();
} else {
  window.addEventListener('ribbit-secret-proxy:ready', onReady, { once: true });
}
```
