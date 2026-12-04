# 添付ファイルプレビュープラグイン

ファイルフィールドにアップロードされた添付ファイルを、ダウンロードすることなくブラウザ上でプレビューできるプラグインです。

## 外部連携 API

他のプラグインやカスタマイズ JavaScript から、グローバル API（`window.ribbitKintoneAttachmentPreview`）または `CustomEvent` を通じてプレビュー機能を共有・操作できます。

### グローバル API

```ts
type AttachmentPreviewOpenParams = {
  fileKey: string;      // 必須: kintone のファイルキー
  fileName: string;     // 必須: ファイル名（拡張子で種別判定）
  contentType?: string; // 任意: MIME タイプ（拡張子で判定できない場合の補完）
};

type AttachmentPreviewTargetParams = {
  fileName: string;
  contentType?: string;
};
```

```js
const preview = window.ribbitKintoneAttachmentPreview;

if (preview?.canPreview({ fileName, contentType })) {
  const opened = preview.open({ fileKey, fileName, contentType });
  if (!opened) {
    // 不正パラメータ等で開けなかった場合のフォールバック
  }
}

// 種別確認（'image' | 'pdf' | 'video' | 'audio' | 'markdown' | 'html' | 'text' | 'spreadsheet' | 'document' | 'archive' | 'unsupported'）
const kind = preview?.getPreviewKind({ fileName, contentType });

// 開閉状態の確認・クローズ
if (preview?.isOpen()) {
  preview.close();
}
```

| プロパティ / メソッド | 説明 |
| --- | --- |
| `version` | API バージョン（現在は `1`） |
| `open(params)` | プレビューを開く。入力が受理された場合は `true`、不正引数の場合は開かず `false` を返す |
| `close()` | プレビューを閉じる |
| `isOpen()` | 現在プレビューが開いているかを返す |
| `canPreview(params)` | 指定ファイルがプレビュー対応形式かを返す |
| `getPreviewKind(params)` | プレビュー種別を返す（未対応は `'unsupported'`） |

> 公開オブジェクトは `Object.freeze` および `writable: false` で保護されています。

### CustomEvent 連携

イベント駆動で疎結合に操作する場合は `cancelable: true` でディスパッチしてください。本プラグインが要求を受理すると `event.preventDefault()` を呼ぶため、`!window.dispatchEvent(event)`（または `event.defaultPrevented`）で受理されたかを判定できます。

```js
// プレビューを開く
const openEvent = new CustomEvent('ribbit-kintone-plugin-attachment-preview:open', {
  cancelable: true,
  detail: { fileKey, fileName, contentType },
});
const handled = !window.dispatchEvent(openEvent);

// プレビューを閉じる
window.dispatchEvent(
  new CustomEvent('ribbit-kintone-plugin-attachment-preview:close', {
    cancelable: true,
  })
);
```

### 読み込み順序への対応（Ready イベント）

kintone ではプラグイン間の読み込み順が保証されません。先に読み込まれたプラグインから安全に連携する場合は、`window.ribbitKintoneAttachmentPreview` の確認と `ready` イベントの購読を併用してください。

```js
function setupPreview(api) {
  // api.canPreview / api.open を使った連携初期化
}

if (window.ribbitKintoneAttachmentPreview) {
  setupPreview(window.ribbitKintoneAttachmentPreview);
} else {
  window.addEventListener(
    'ribbit-kintone-plugin-attachment-preview:ready',
    (event) => {
      setupPreview(event.detail.api);
    },
    { once: true }
  );
}
```
