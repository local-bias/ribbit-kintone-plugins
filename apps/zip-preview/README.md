# ZIPファイルプレビュープラグイン

ファイルフィールドにアップロードした ZIP ファイルを、ダウンロードすることなく中身をプレビューできるプラグインです。

## 外部連携 API

他のプラグインやカスタマイズ JavaScript から、グローバル API（`window.ribbitKintoneZipPreview`）または `CustomEvent` を通じて ZIP プレビュー機能を共有・操作できます。

### グローバル API

```ts
type ZipPreviewOpenParams = {
  fileKey: string;      // 必須: kintone のファイルキー
  fileName: string;     // 必須: ファイル名
  contentType?: string; // 任意: MIME タイプ
};

type ZipPreviewTargetParams = {
  fileName: string;     // 必須: ファイル名
  contentType?: string; // 任意: MIME タイプ
};
```

```js
const preview = window.ribbitKintoneZipPreview;

if (preview?.canPreview({ fileName, contentType })) {
  const opened = preview.open({ fileKey, fileName, contentType });
  if (!opened) {
    // 不正パラメータ等で開けなかった場合のフォールバック
  }
}

if (preview?.isOpen()) {
  preview.close();
}
```

| プロパティ / メソッド | 説明 |
| --- | --- |
| `version` | API バージョン（現在は `1`） |
| `open(params)` | ZIP プレビューを開く。入力が受理された場合は `true`、不正引数の場合は開かず `false` を返す |
| `close()` | ZIP プレビューを閉じる |
| `isOpen()` | 現在 ZIP プレビューが開いているかを返す |
| `canPreview(params)` | 指定ファイルが ZIP プレビュー対応形式かを返す |

> 公開オブジェクトは `Object.freeze` および `writable: false` で保護されています。

### CustomEvent 連携

`cancelable: true` でディスパッチすると、本プラグインが要求を受理した場合に `event.preventDefault()` が呼ばれるため、`!window.dispatchEvent(event)`（または `event.defaultPrevented`）で受理判定できます。

```js
// ZIP プレビューを開く
const openEvent = new CustomEvent('ribbit-kintone-plugin-zip-preview:open', {
  cancelable: true,
  detail: { fileKey, fileName, contentType },
});
const handled = !window.dispatchEvent(openEvent);

// ZIP プレビューを閉じる
window.dispatchEvent(
  new CustomEvent('ribbit-kintone-plugin-zip-preview:close', {
    cancelable: true,
  })
);
```

### 読み込み順序への対応（Ready イベント）

```js
if (window.ribbitKintoneZipPreview) {
  setupZipPreview(window.ribbitKintoneZipPreview);
} else {
  window.addEventListener(
    'ribbit-kintone-plugin-zip-preview:ready',
    (event) => {
      setupZipPreview(event.detail.api);
    },
    { once: true }
  );
}
```
