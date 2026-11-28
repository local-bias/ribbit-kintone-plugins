# @repo/kintone

kintone プラグイン開発のためのユーティリティ関数群です。

## インストール

このパッケージはワークスペース内のパッケージとして使用されます。

```json
{
  "dependencies": {
    "@repo/kintone": "workspace:*"
  }
}
```

## Proxy Fetch

`kintone.plugin.app.proxy` を `fetch` API に近いインターフェースでラップしたユーティリティです。

### 基本的な使用方法

```typescript
import { proxyFetch } from '@repo/kintone';

// GET リクエスト
const response = await proxyFetch(kintone.$PLUGIN_ID, 'https://api.example.com/data');

if (response.ok) {
  const data = response.json();
  console.log(data);
} else {
  console.error('Request failed:', response.status);
}
```

### POST リクエスト

```typescript
import { proxyFetch } from '@repo/kintone';

const response = await proxyFetch(kintone.$PLUGIN_ID, 'https://api.example.com/data', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: { key: 'value' },
});

if (response.ok) {
  const result = response.json();
  console.log('Created:', result);
}
```

### ProxyFetcher の使用

同じプラグインから複数回リクエストを送信する場合は、`createProxyFetcher` を使用すると便利です。

```typescript
import { createProxyFetcher } from '@repo/kintone';

// fetcher を作成（プラグイン ID を固定）
const fetcher = createProxyFetcher({ pluginId: kintone.$PLUGIN_ID });

// 以降は URL とオプションのみで呼び出し可能
const users = await fetcher('https://api.example.com/users');
const items = await fetcher('https://api.example.com/items', {
  method: 'POST',
  body: { name: 'new item' },
});
```

## API リファレンス

### `proxyFetch(pluginId, url, options?)`

kintone proxy を使用して HTTP リクエストを送信します。

**パラメータ:**

| 名前     | 型                  | 説明                  |
| -------- | ------------------- | --------------------- |
| pluginId | `string`            | kintone プラグイン ID |
| url      | `string`            | リクエスト先 URL      |
| options  | `ProxyFetchOptions` | リクエストオプション  |

**ProxyFetchOptions:**

| プロパティ | 型                                     | デフォルト  | 説明               |
| ---------- | -------------------------------------- | ----------- | ------------------ |
| method     | `'GET' \| 'POST' \| 'PUT' \| 'DELETE'` | `'GET'`     | HTTP メソッド      |
| headers    | `Record<string, string>`               | `{}`        | リクエストヘッダー |
| body       | `unknown`                              | `undefined` | リクエストボディ   |

**戻り値: `ProxyFetchResponse`**

| プロパティ | 型             | 説明                                     |
| ---------- | -------------- | ---------------------------------------- |
| status     | `number`       | HTTP ステータスコード                    |
| ok         | `boolean`      | ステータスコードが 200-299 の場合 `true` |
| body       | `string`       | 生のレスポンスボディ                     |
| json()     | `() => T`      | レスポンスを JSON としてパース           |
| text()     | `() => string` | レスポンスを文字列として取得             |

### `createProxyFetcher(config)`

プラグイン ID を固定した fetcher 関数を生成します。

**パラメータ:**

| 名前   | 型                 | 説明             |
| ------ | ------------------ | ---------------- |
| config | `ProxyFetchConfig` | 設定オブジェクト |

**ProxyFetchConfig:**

| プロパティ | 型       | 説明                  |
| ---------- | -------- | --------------------- |
| pluginId   | `string` | kintone プラグイン ID |

**戻り値:** `ProxyFetcher` - URL とオプションのみを受け取る fetcher 関数
