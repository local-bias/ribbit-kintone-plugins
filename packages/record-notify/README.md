# @repo/record-notify

レコードの追加・編集・ステータス変更を外部のチャットツールへ通知するプラグイン（Chatwork 用・Slack 用など）で共通に使う部品です。送信先ごとの API 呼び出しは各プラグイン側に置き、`.` には kintone グローバルに依存しない純粋な処理だけを置きます。kintone ランタイムに依存するヘルパー（プロキシ設定・デスクトップイベントハンドラ）は `./kintone` サブパスへ分離しています。

- `NotifyRuleBaseSchema` / `getNewNotifyRuleBase`: 通知条件（トリガー・絞り込み条件・本文ひな形）の設定スキーマ
- `resolveTrigger` / `isTriggerEnabled`: kintone イベントと通知トリガーの対応
- `evaluateConditions`: レコードが絞り込み条件に一致するかの判定
- `renderTemplate`: 本文ひな形への `{{フィールドコード}}` などの差し込み
- `renderNotifyBody`: トリガー・絞り込み評価・ひな形差し込み・レコードリンク付与
- `planProxyTokenSave`: 保存時のプロキシトークン判定（純粋関数）
- `buildRecordUrl`: レコード詳細画面の URL
- `./kintone`: `isProxyTokenRegistered` / `registerProxyToken` / `createNotifyEventHandler` / `NOTIFY_EVENTS`
