# 添付ファイルプレビュープラグイン

ファイルフィールドにアップロードされた添付ファイルを、ダウンロードすることなくブラウザ上でプレビューできるプラグインです。

## 外部連携 API

他のスクリプトから以下のグローバル API またはカスタムイベントでプレビューを開けます。

```js
window.ribbitKintoneAttachmentPreview.open({
  key: fileKey,      // 必須: ファイルキー
  name: fileName,    // 必須: ファイル名（拡張子で種別判定）
  contentType: mime, // 任意: MIMEタイプ
});

window.dispatchEvent(
  new CustomEvent('ribbit-kintone-plugin-attachment-preview:open', {
    detail: { fileKey, fileName, contentType },
  })
);
```
