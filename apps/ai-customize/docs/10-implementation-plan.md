# 10. 実装計画

## 0. 進捗（2026-12-13）

| Phase | 状態 |
| --- | --- |
| P-1 | 実機確認は未実施。本番配布の前にこの文書の実機項目と末尾のシナリオを確認する |
| P0 | OSSビルドと開発鍵によるstandalone ZIP作成をローカルで確認。本番CDN・配布は未実施 |
| P1〜P3 | 実行基盤・ランチャー・読み取りチャットを実装。実テナントでの動作は未検証 |
| P4 | 承認付きの書き込み、対話ログの保存・復元、詳細からの相談を実装 |
| P5 | 設定・許可リスト・接続確認・日英表示・管理アプリのフィールド定義・アイコンを実装。[導入手順](../README.md)を参照 |

### 実装上の判断

- 外部AIのモデルIDは自由入力。候補の固定リストを持たず、入力中のキーと登録済みのキーの両方で明示的な接続確認を用意した。テスト送信には費用が発生し得るため、保存時に自動送信しない。
- [kintone AI（APIラボ）](https://cybozu.dev/ja/kintone/docs/api-lab/js-api/ai/generate-text/)は `kintone-model.ts` から直接呼び出す。モデル一覧は `kintone-settings.ts` に集約。ツール呼び出しは最終の構造化出力から最大1件だけ組み立て、AI SDKの引数検証・承認・実行を経由する。外部プロキシへの代替送信は行わない。APIラボの変更時にはモデル・入力制限とストリーム仕様を再確認する。
- 対話ログは生成完了後に最新の保存版を照合してから、対話ログ欄だけを更新する。ツールの生の入出力や承認理由を保存せず、ツール名・結果の状態・承認判断・ハッシュを残す。再開時は本文のみ復元し、コードの読み直しを承認してから送る。
- 「全員」への変更では旧保存先も確認する。旧欄が未整理・閲覧不可、または保存オフで現在の欄にログが残っていれば公開を止める。管理アプリの変更履歴は消去しない。
- アプリの自動作成は行わない。設定画面では型・重複・必須項目を検査し、選択肢の欠落は接続確認と入力欄で知らせる。

## 1. フェーズ

各フェーズの終わりで動くものができ、次のフェーズに進める状態にする。

| Phase | 目的 | 完了の定義 |
| --- | --- | --- |
| **P-1** | 実機スパイク | event bridge、プロキシ、CSP、管理アプリ権限を最小コードで検証し、結果を記録する |
| **P0** | 足場 | プラグインが空のまま `pnpm build` を通り、kintoneに入れられる |
| **P1** | アセットの実行 | 手でレコードを作れば、JS/CSSが対象アプリで動く。セーフモードが効く |
| **P2** | ランチャーと一覧 | 右下から一覧を開け、スイッチで有効・無効を切り替えられる |
| **P3** | チャット(読み取り) | AIと会話でき、読み取り系ツールが動く。コードは提案されるだけ |
| **P4** | チャット(書き込み) | 承認フロー付きで登録・更新・削除ができる |
| **P5** | 仕上げ | 設定画面の検証、i18n、エラー体験、ドキュメント |

**P1 と P2 だけでも単体で価値がある**(手書きのカスタマイズを管理する仕組みとして使える)。
AIが期待通りに動かなくてもここまでは出せる、という順序にしてある。

本実装は先行した。P-1が完了するまで本番配布しない。特に `new Function` の本番CSP、起動ゲート(showでPromiseを返したときの実機挙動と待ち時間)、
`kintone` ファサード、exact changeイベント、proxyの中断/timeout、publicレコードのACLは文書だけでは確定できない。

## 2. タスク分解

### P-1: 実機スパイク(実装ゲート)

- [ ] **起動ゲート**: PC版show系4イベントでPromiseを返し、保留中に取得したアセットの返却event(値の上書き・disabled)が
      初回表示で反映されることを確認する(2018年のフォーラム投稿にある「Thenable不可」エラーが出ないこと)
- [ ] ゲート保留中の画面の挙動(追加・編集画面で入力できるか、入力が返却eventで上書きされるか、他プラグインのshowが待つか)を記録する
- [ ] ゲート待ち時間 p50/p95 を 一覧・詳細・追加・編集 × Chrome / Firefox / Safari × 低速回線・低スペック端末で測る
- [ ] 詳細⇄編集のページ内遷移、ページ送りで、画面種別ごとのゲートと `<style>` の切り替えが正しく動く
- [ ] 同期登録のshow + 遅延登録のsubmit・exact changeのbridgeが、event / Promise / falseをkintoneへ返せる
- [ ] `kintone` ファサード(プロパティを写したオブジェクト)越しに `api` / `api.url` / `events.on` / `Promise` / `app.record.*` が本物と同じに動く
- [ ] 書き込み権限の無いアセットで、`fetch` 直接のPOST/PUT/DELETEがCSRFトークン不足で失敗することを確認する
- [ ] `kintone.proxy` がリダイレクト(3xx)をサーバー側で追従するかを確認する(外部通信の通信先制御が最初の送信先までに限られるかどうか)
- [ ] 本番ビルドの `new Function` が対応ブラウザーとkintone CSPで動く
- [ ] `setProxyConfig` の前方一致、保存済み認証headerによるsentinel上書き、3xx、**実測timeout**を確認する
      (Abortは実測不要。`ketch@0.4.0` が `signal` を読まないことはソースで確定済み)
- [ ] **`kintone.proxy` がプラグイン設定画面で使えるか**を確認する。使えないなら接続確認を操作画面へ移す
      (`kintone.plugin.app.proxy` が設定画面で使えないことは公式仕様で確定済み)
- [ ] `ketch`へRequestを直接渡さずURL + RequestInitへ展開したとき、method/header/bodyが各providerで保持されることを確認する
- [ ] 各providerの実endpointを記録し、`buildProxyEndpoint` のテーブルを確定する(Googleはmodel、Azureはdeploymentで変わる)
- [ ] `getRecordACLEvaluate` がフィールド単位の `editable` を返すこと、推奨ACL構成での値を実測する
- [ ] ゲストスペースの対象アプリから、別スペースの管理アプリを読めないことを確認する(管理アプリ分割の根拠)
- [ ] private/public別のレコードACL・フィールドACLをテンプレートで再現し、REST API直接更新も拒否される
- [ ] 通常/ゲストスペースの同一app ID fixtureで対象座標の分離を確認する
- [ ] 100件、1コード128KiB、有効コード合計2MiBの取得・構文検査・評価の所要時間を測り、上限値を確定する
- [ ] 検証結果を本ドキュメントへ記録する

### P0: 足場

- [x] `apps/ai-customize/` を `apps/tab` を雛形に作成(`package.json` / `tsconfig.json` / `plugin.config.mjs`)
  - `plugin.config.mjs`: `key = 'ai-customize'`、`port: 6329`(既存27ポートと未衝突を確認済み)、`version: '1.0.0'`
  - manifest の `name` / `description` を8言語ぶん記述。v1ではmobile bundleを登録しない
  - **catalogへ新規登録しない。** catalog未登録の依存は `apps/ai-chat` / `apps/tab` と同じレンジを直書きする
    (`catalogMode: strict` のため、catalogへ入れると全アプリの書き換えが必要になる)
- [ ] 本番配信は[運用手順](../../../docs/operations.md)に従い、リリース後にCDN上のJS/CSSとマニフェストの対応を確認する。
- [x] `src/lib/{global,constants,i18n}.ts`(`event-manager.ts` は不要だったため作らない。イベントは起動ゲートとブリッジが登録する)
- [x] `src/contents/{config.html,icon.png}`、`src/styles/{desktop,config}.css`
- [x] `src/schema/plugin-config.ts`(→ 03)、`src/lib/plugin.ts`(復元・移行・既定値)
- [x] 空の `src/desktop/index.ts` と `src/config/` で `pnpm build` / `pnpm check-types` を通す

### P1: アセットの実行

- [x] `src/schema/asset.ts`
- [x] `src/lib/asset-mapper.ts` + テスト
- [x] `src/lib/asset-query.ts` + テスト
- [x] `src/lib/asset-filter.ts` + テスト ← **最初にテストを書く**
- [x] セーフモードの判定 + テスト(`src/lib/browser-storage.ts` の `isSafeMode` / `buildSafeModeUrl`)
- [x] ローカル無効化 + テスト(`src/lib/browser-storage.ts` の `readMutedIds` / `writeMutedIds`)
- [x] ~~`src/lib/hash.ts`~~ 同期キャッシュの廃止(ADR-33)で差分判定が不要になったため作らない
- [x] `src/lib/kintone-request-classifier.ts`(`classifyKintoneRequest`) + テスト ← **最初にテストを書く**
- [x] `src/lib/capability-detector.ts`(`detectCapabilityUsage`) + テスト
- [x] `src/lib/external-target.ts`(`normalizeExternalPattern` / `matchExternalTarget`) + テスト ← **最初にテストを書く**
- [x] `src/lib/event-bridge.ts` + テスト(持ち主つき登録、show以外の遅延native登録、適用画面での配信フィルタ、返却event/Promiseの合成)
- [x] `src/lib/asset-kintone.ts`(ファサード: events / api / proxy / plugin.app.proxy / getRequestToken) + テスト
- [x] `src/lib/launch-gate.ts`(画面種別ごとのゲート、タイムアウト、遅延到着時の扱い) + テスト
- [x] `src/lib/injector.ts`(CSS注入)
- [x] `src/lib/runner.ts`(JS評価・sourceURL・迂回パターンの実行規則・エラー隔離・サーキットブレーカー)
- [x] `src/lib/asset-repository.ts`(取得のみ)
- [x] 100件、1コード128KiB、有効コード合計2MiBのfail-closed上限とエラー表示
- [x] `src/desktop/bootstrap.ts`(取得開始・showの同期登録)、`src/desktop/runtime.ts`、`src/desktop/index.ts`(`event.tsx` は不要)
- [ ] 手動テスト S1(設定なしで壊れないこと)、S4、S5、S12

### P2: ランチャーと一覧

- [x] `src/desktop/launcher/mount.tsx`(`apps/tab` の `render.ts` に準拠。`ComponentManager` は使わない = バンドル肥大回避)。描画は `bootstrap()` の戻り値で `index.ts` が行い、起動ゲートをUIに依存させない
- [x] 判定の純粋関数 + テスト: `asset-access.ts`(フィールド単位の編集可否)、`asset-toggle.ts`(スイッチの操作)、`asset-panel.ts`(一覧の行)、`asset-usage.ts`(詳細の使用箇所)、`launcher-status.ts`(起動ボタンのバッジ)、`relative-time.ts`
- [x] `src/desktop/launcher/services.ts`(一覧の取得・状態の更新・アクセス権・ローカル無効化・sessionStorageの窓口)
- [x] `src/desktop/states/launcher.ts`(パネル・一覧・切り替えの状態を1つにまとめた) + テスト
- [x] `src/lib/permission.ts` + テスト(`canPublish`。`canChat`はP3で同じ`isAllowedViewer`を使う)
- [x] `components/{launcher,launcher-button,launcher-menu,panel,status-banner}.tsx`(ホットゾーンは採用しない。06の2章)
- [x] `components/{asset-list,asset-row,asset-detail,code-view}.tsx`(詳細は読み取り専用。編集は管理アプリのレコードから)
- [x] `asset-repository` に `status` の更新を追加(revisionの楽観ロック、競合時は一覧を取り直す)
- [x] `asset-repository` に任意項目の更新(`updateAssetFields`)・実行順の一括更新・削除・追加を追加(いずれもrevisionつき)
- [x] `getRecordACLEvaluate` による編集可否判定とキャッシュ
- [x] 有効スイッチ(レコード更新 / ローカル無効化のフォールバック)
- [x] 権限チップ、詳細での使用箇所の表示、拒否の記録(同じ内容をまとめて件数表示)
- [x] 権限スイッチ(付与時の確認)、外部通信の3択と通信先の一覧編集。変更はこのタブのファサードへ即時反映
- [x] 影響範囲の変更(`canPublish`)、詳細でのコード編集・複製・削除
- [x] `src/lib/asset-order.ts`(並べ替え後の採番) + テスト
- [x] 実行順のドラッグ並べ替え(`@dnd-kit`。`updateAllRecords` で一括更新、楽観的更新、権限による無効化)
- [x] JS有効化時の「再読み込みが必要」導線
- [ ] 手動テスト S2の1〜6(手書きCSSで)、S4-2、S6

### P3: チャット(読み取り)

- [x] `src/lib/ai/proxy-fetch.ts`(endpoint完全一致・中断・タイムアウト・ketchの異常応答・sentinelヘッダーの除去) + テスト(実ketchを通す契約テストを含む)
- [x] `ai@7` の `ToolLoopAgent` と公式provider packages `@ai-sdk/*` を追加(`minimumReleaseAge` を満たす版を下限にする)
- [x] 最初に `MockLanguageModelV4` で承認要求 → `tool-approval-response` による再開 → `prepareCall` 経由の `toolsContext` の上書き、の契約テスト(`sdk-contract.test.ts`)
- [x] `provider-factory.ts` + `endpoint.ts`(送信先の算出・正規化・認証ヘッダー)。実際の送信先と算出結果の一致を外部AIでテスト。providerは動的import。
- [x] AI SDKエラーから表示用判別共用体への変換 + テスト
- [x] `src/lib/ai/prompt.ts` + テスト
- [x] `src/lib/ai/tools.ts`(読み取り系1〜8。`tool-handlers.ts`には分けず、入出力は`ChatToolServices`で受ける) + テスト
- [x] `get_record_sample` / `read_asset` の送信前承認(承認前は値を取得しない)。承認カード(`components/chat/approval-card.tsx`)
- [x] `tool-approval-response` による再開と、承認をまたいだ累積step管理。承認の応答は再開が成功してから履歴へ(ADR-44)
- [x] `src/lib/ai/agent.ts`(`ToolLoopAgent` + step上限 + 承認は許可リスト以外全て。ADR-45)。**ストリーミングは使わない**
- [x] `src/lib/ai/chat-session.ts`(状態遷移の純粋関数) + `src/desktop/states/chat.ts`
- [x] `components/chat/{chat-panel,chat-message,tool-call-card,approval-card}.tsx`
- [x] 生成中の経過時間表示と、往復ごとのツールカード(`onStepEnd`。表示だけ)
- [x] `ai`とプロバイダーの評価をチャットの開始まで遅らせる(配布は1ファイル。ADR-47)
- [x] コンテキスト表示(対象アプリ・画面・レコード送信の有無・送信先)と「AIに送信される情報」
- [x] 設定画面のAI(前倒し。APIキーはproxy設定へ。保存済みの送信先を基準に再入力を求め、別ホストへの登録は確認。インポートで登録を消す)
- [ ] 手動テスト S7

### P4: チャット(書き込み)

- [x] `src/lib/code-validator.ts` + テスト(構文・迂回パターン・宣言した権限と使用状況の一致・「制限なし」が要る呼び出し・送信先の正規化と照合・組み立てた送信先の読み込み・文字数。警告: 不要な権限と送信先・実行時に判定する呼び出し・一括処理・認証情報らしき文字列・`http:`)
- [x] 書き込み系ツール(9〜12)は `src/lib/ai/write-tools.ts`(入力スキーマと上書きは `write-approval.ts`)。入出力は `WriteToolServices` で受ける + テスト
  - 実行直前に取り直して、対象座標・所有者・revision・レコードとフィールドのアクセス権・公開権限・人が付けた強い権限を再検証する
  - 同じツール呼び出しは2回保存しない(承認後の再開を再試行すると、SDKが承認済みのツールを再実行するため)
  - 入力だけで保存できないと分かる `write_asset` は承認を求めずに実行させ、拒否の理由をAIへ返す(`toolApproval` で `not-applicable`)。
    `execute` は `toolsContext` に承認の印が無ければ保存しない(二重の確認)
- [x] 承認カード(`components/chat/{write-approval-card,state-approval-card,approval-parts}.tsx`)。`approval-dialog.tsx` は作らず、チャット内のカードにした
  - 新規は全文、更新は既存との行単位の差分(`src/lib/line-diff.ts`)
  - 影響範囲(公開権限が無ければ「全員」を選べない)、保存後すぐ有効(新規CSSのみ)、権限と送信先のチェック(外すだけ。外すと「実行時に拒否されます」)
  - 保存できない理由と警告、CSSのプレビュー、削除の代わりに無効にする
- [x] 再開時の `options.approvals` → `prepareCall` → 書き込みツールの `toolsContext` による上書き(`scope` / `enableAfterSave` / `permissions` / `externalUrls`)と、
      適用結果(`appliedScope` など)をツール結果へ載せる処理。`order` / `screens` の上書きは承認カードに出していない(AIの指定のまま)
- [x] `preview_css`(CSSのみ。外部の参照を含むCSSは当てない。「プレビューを解除」・パネルを閉じる・画面の移動・新しい会話で外す。JSは無効で保存してレビュー)
- [x] 保存・削除の後に一覧を取り直し、CSSはその場で付け直す。有効なJSの変更は再読み込み待ちにする
- [x] 新規作成で、対応付けていれば「モデル」フィールドに `provider:model` を書く
- [x] `src/lib/ai/conversation.ts`(保存用/送信用の整形) + テスト
- [x] `conversation` フィールドへの対話ログ保存と復元。**`savesConversation` が有効なときだけ**
- [ ] 手動テスト S8
- [x] 全書き込みの承認と、承認後の権限/revision再検証
- [ ] 手動テスト S2 全体、S3

### P5: 仕上げ

- [x] 設定画面のフォーム一式(→ 03 の6ブロック)
- [x] 設定画面の検証と「接続を確認」ボタン
- [x] APIキーのプロキシ設定への保存
- [x] 設定・対話ログ・診断の利用者向け表示に日本語と英語を追加
- [x] 設定不備・受信失敗・ツール非対応・対話ログの保存と復元失敗の表示を確認
- [x] `docs/templates/asset-app.json`(管理アプリのフィールド定義)。**自動作成機能は作らない**(方針決定済み)
- [x] アイコン(`icon.png`)
- [ ] 手動テスト全シナリオ
- [x] 独立した読み取り専用レビュー（機能とセキュリティ）
- [ ] 導入前のセキュリティチェック（ACL・権限既定値・外部通信制限・APIキー保護）を完了する

## 3. 見積もりの目安

| Phase | 規模感 |
| --- | --- |
| P-1 | 中(実機検証。後戻り防止のため省略不可) |
| P0 | 小 |
| P1 | **大**(このプラグインの核。起動ゲート・イベントブリッジ・ファサードが難所) |
| P2 | 中 |
| P3 | 中〜大(AI SDK統合、プロキシ境界、型付きツール) |
| P4 | 中〜大(承認UIと検証) |
| P5 | 中 |

## 4. 実装時の注意

### リポジトリ規約

- **依存のバージョンは `catalog:` を使う**。catalog登録済みの依存にレンジを直書きすると更新時に落ちる。
- 状態管理は Jotai を使い、共通の `store` / `states` / `loadable` は `@repo/jotai` を参照する。
- Tailwind は desktop 側で `rad:` プレフィックス + preflight なし。ただし**kintoneのDOMへ差し込むUIには効かない**ため、ランチャーとパネルは emotion で書く(→ 02)。
- `node_modules` 経由の `@repo/*` のクラスを使う場合は `@source` の明示が必要。
- `ComponentManager`(`@konomi-app/kintone-utilities-react`)は操作画面で使わない。約760KB増える。`apps/tab/src/desktop/render.ts` の自前実装を写す。

### 設計上、手を抜いてはいけない点

1. **`shouldApply` のテスト**。ここが漏れると情報漏洩になる。
2. **セーフモードがアセットの実行結果に依存しないこと**。起動順序を守る。
3. **JSの再実行をしないこと**。差分検知は通知にとどめる。
4. **公開権限の既定値**。未設定 = 管理者のみ。
5. **対象を `(guestSpaceId, appId)` で照合し、ID入力ツールを毎回認可すること**。
6. **APIキーを通常設定に書かず、proxy endpointを完全一致で制限すること**。
7. **書き込みを常に承認し、承認後に権限とrevisionを再検証すること**。
8. **対話ログへDOM・レコード・コードの生ツール出力を保存しないこと**。
9. **起動ゲートは必ずeventを返し、タイムアウトを持つこと**。ここは全ユーザーの全画面のクリティカルパスである。
10. **承認の再開をAI SDKの `tool-approval-response` に任せ、承認画面と実際に保存される内容を一致させること**。
11. **権限の判定をパスとbodyで行うこと**。メソッドだけで判定すると `bulkRequest` 経由の削除を通す。

### 参考にする既存実装

| やりたいこと | 参照先 |
| --- | --- |
| プラグイン設定の復元・移行 | `apps/tab/src/lib/plugin.ts` |
| バージョン付きスキーマ | `apps/tab/src/schema/plugin-config.ts` |
| 軽量な描画先管理 | `apps/tab/src/desktop/render.ts` |
| 右下フローティングボタン | `apps/ai-butler/src/desktop/components/floating-button.tsx` |
| AIクライアント + ketch | `apps/ai-chat/src/lib/ai.ts`, `apps/ai-butler/src/lib/ai.ts` |
| AI SDK + custom fetch | `apps/ai-chat/package.json`, `apps/ai-chat/src/lib/ai.ts`, `apps/ai-chat/src/lib/browser.ts` |
| `@dnd-kit` による並べ替え | `apps/if`, `apps/bridge`, `apps/my-theme` などの設定画面 |
| 設定画面の共通ストア | `packages/plugin/src/react/store.ts` |
| アプリ・フィールド選択UI | `apps/reference-table/src/config/components/model/form/index.tsx` |
| 所属情報の解決 | `apps/tab/src/desktop/public-state.ts` の `viewerAtom` |
| i18n | `apps/tab/src/lib/i18n.ts` |

## 5. 実機確認シナリオ（未実施）

顧客データを含まない検証用アプリで、管理者と一般利用者の2アカウントを用意する。試験日、環境、実測値、失敗時の事象を記録する。

| 項目 | 確認すること |
| --- | --- |
| S1 初回導入 | 未設定時は対象アプリが通常どおり開く。空の管理アプリを設定するとランチャーと空の一覧が開く |
| S2 CSS | 依頼、プレビュー、非公開での保存、再読み込み、他人への非適用を順に確認する |
| S3 JS | 新規は無効。公開権限の有無を確認し、レビュー後に有効化して再読み込みする |
| S4 障害と復旧 | 例外が他のコードを止めない。セーフモードで無効化し、通常表示へ戻す |
| S4-2 実行順 | CSSの並べ替えが即時反映され、編集不可のレコードを含むときは操作できない |
| S5 起動 | 初回show、ページ内移動、低速回線、タイムアウト後のJS停止と再読み込みを確認する |
| S6 ローカル無効化 | 閲覧者の無効化がレコードや別ブラウザーに反映されない |
| S7 AI接続 | 送信先・モデル・料金確認、未登録キー、無効なキー、ツール非対応、プロバイダー切替、組織だけでの許可を確認する |
| S7-2 承認 | 送信拒否、中断、再試行、削除直前の競合で、未承認の送信や二重書き込みがない |
| S7-2 kintone AI | APIラボの有効・無効、モデルごとの接続、構造化出力による操作候補、承認・却下、上限・クレジット不足、停止時の動作、外部AIとの切り替え時の旧キー解除を確認する |
| S8 対話ログ | 無効時の非保存、最後の回答、本人による再開、公開時の本文除去、旧保存先の残存、ログだけの保存失敗を確認する |
| S9 モバイル | ランチャーもカスタマイズも読み込まれない |
| S10 権限 | ゲストスペース、所有者、権限失効、共有PCのユーザー切替、変更履歴、REST直接操作を確認する |
| S11 情報管理 | プロキシへの登録と送信先制限、通常設定とエクスポートにキーが含まれないことを確認する |
| S12 操作制限 | 権限の追加と取消、外部通信先、拒否時の表示、再読み込み前後の差を確認する |
