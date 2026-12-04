# シークレットプロキシプラグイン（Secret Proxy Plugin）

kintone の JavaScript カスタマイズから外部 API を呼び出す際に、API キーや認証トークンなどのシークレットをクライアントコードに一切露出させず、`window.ribbitSecretProxy` 経由で安全に通信するための開発者向けプラグインです。

PC・モバイルの両画面に対応しています。

## 主な特徴

- **シークレットの完全秘匿**: 認証ヘッダー（`headers`）および秘匿パラメータ（`data`）は `kintone.plugin.app.setProxyConfig` により kintone サーバー側へ保存されます。ブラウザの DevTools や通常設定（`getConfig`）、設定エクスポート JSON にはシークレットの値が一切含まれません。
- **ホワイトリスト制御**: 設定画面で登録・有効化した URL（オリジン一致＋パスセグメント前方一致、`https://` のみ）および HTTP メソッドのみ実行を許可します。パストラバーサルやドメイン前方一致偽装もブロックします。
- **改ざん防止**: `window.ribbitSecretProxy` は `Object.freeze` および読み取り専用・再定義不可プロパティとして公開されます。
- **複数スタイル対応のグローバル API**:
  - `request(profileKey, init)` — プロファイルキー指定（ベース URL をカスタマイズ JS に書かずに呼び出し可能）
  - `fetch(input, init)` — Fetch API 互換（`Response` を返却）
  - `proxy(url, method, headers, data)` — `kintone.plugin.app.proxy` 互換（`[body, status, headers]` を返却）
  - `upload(url, method, headers, data)` — `kintone.plugin.app.proxy.upload` 互換（`POST` / `PUT` のバイナリ送信）
  - `listProfiles()` / `hasProfile(profileKey)` — 有効なプロファイルのメタデータ参照（シークレット値は非公開）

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

- `body` にプレーンオブジェクトを渡した場合、`POST` / `PUT` では自動的に `JSON.stringify` と `Content-Type: application/json` が付与されます（明示的にヘッダーを指定した場合はそちらが優先されます）。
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

### 3. `kintone.plugin.app.proxy` 互換で呼び出す

```js
const [body, status, headers] = await window.ribbitSecretProxy.proxy(
  'https://api.example.com/v1/items',
  'POST',
  { 'Content-Type': 'application/json' },
  JSON.stringify({ name: 'test' })
);
```

### 4. バイナリファイルをアップロードする（`POST` / `PUT`）

```js
const [body, status, headers] = await window.ribbitSecretProxy.upload(
  'https://api.example.com/v1/files',
  'POST',
  { 'Content-Type': 'application/pdf' },
  { format: 'RAW', value: pdfBlob }
);
```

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
