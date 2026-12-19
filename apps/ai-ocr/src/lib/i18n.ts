import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    // 共通設定: AI プロバイダー
    'config.common.section.ai': 'AI接続設定',
    'config.common.description.ai':
      'AI-OCR（画像・PDF読み取り）に使用する生成AIプロバイダーとモデルを設定します。APIキーはKintoneのプラグインProxy設定へ安全に保存され、操作画面へは返されません。',
    'config.common.description.aiKintone':
      'KintoneのAI機能（APIラボ）を使用する設定です。APIキーの管理は不要です。',
    'config.ai.providerType': 'AIプロバイダー',
    'config.ai.provider.openai': 'OpenAI',
    'config.ai.provider.anthropic': 'Anthropic (Claude)',
    'config.ai.provider.google': 'Google (Gemini)',
    'config.ai.provider.azure-openai': 'Azure OpenAI',
    'config.ai.provider.openrouter': 'OpenRouter',
    'config.ai.provider.custom': 'OpenAI互換カスタムAPI',
    'config.ai.provider.kintone': 'Kintone AI（APIラボ・画像未対応）',
    'config.ai.provider.kintoneReady': 'Kintone AI（APIラボ）',
    'config.ai.model': 'モデルID',
    'config.ai.model.help':
      'Vision対応モデルを指定してください（例: gpt-4.1-mini / claude-sonnet-4-5 / gemini-2.5-flash）。',
    'config.ai.baseUrl': 'ベースURL',
    'config.ai.baseUrl.help':
      'https:// で始まる OpenAI 互換 API のベース URL（例: https://api.example.com/v1）。',
    'config.ai.azureResourceName': 'Azure リソース名',
    'config.ai.azureDeploymentName': 'Azure デプロイ名',
    'config.ai.azureApiVersion': 'APIバージョン（省略可）',
    'config.ai.azureApiVersion.help': '空の場合は既定のバージョン（v1）を使用します。',
    'config.ai.apiKey': 'APIキー',
    'config.ai.apiKey.help':
      '新しいキーを入力して保存するとProxy設定に安全に保管されます。空のまま保存すると現在の登録を維持します。',
    'config.ai.apiKey.show': 'APIキーを表示',
    'config.ai.apiKey.hide': 'APIキーを隠す',
    'config.ai.adminNotice':
      '送信したファイル（画像・PDF）は設定したAIプロバイダーへ送信されます。機密文書の取り扱いポリシーを確認したうえでご利用ください。',
    'config.ai.endpoint': '送信先: {0}',
    'config.ai.key.saved': 'APIキーは登録済みです',
    'config.ai.key.willSave': '保存時に入力されたAPIキーを登録します',
    'config.ai.key.reenter': '送信先が変更されました。APIキーを再入力してください',
    'config.ai.key.missing': 'APIキーが未登録です',
    'config.ai.kintoneSwitch': '保存すると、以前に登録した外部APIキーのProxy設定を削除します。',
    'config.ai.kintoneVisionNotice':
      '現在のKintone JavaScript API（kintone.ai.generateText）はテキスト入力のみ対応しており、画像・PDFのAI-OCRには未対応のため選択できません。将来のAPI対応時に有効化できるよう構成を準備済みです。現在は外部Vision対応プロバイダーを選択してください。',
    'config.ai.pdfNotice':
      'PDFファイルの直接送信は OpenAI / Anthropic / Google に対応しています。Azure OpenAI / OpenRouter / カスタムAPI ではモデル仕様によりPDFが拒否される場合があるため、画像形式（PNG / JPEG / WebP）の利用を推奨します。',
    'config.ai.advancedTitle': '詳細オプション',
    'config.ai.advancedSummary': '画像リサイズ上限・共通システム指示',
    'config.ai.advancedDefault': '既定値',
    'config.ai.advancedChanged': '{0}件変更済み',
    'config.ai.maxImageEdgePx': '送信画像の長辺上限 (px)',
    'config.ai.maxImageEdgePx.help':
      '大きい画像をこのサイズ以下に縮小してからAIへ送信します（512〜4096px、既定 2048px）。Kintone Proxyの通信サイズ超過を防ぎます。',
    'config.ai.additionalSystemPrompt': '共通の追加指示（任意）',
    'config.ai.additionalSystemPrompt.help':
      '全条件に共通してAIへ伝えたいルール（日付表記、社名フォーマット、通貨単位など）を記述できます。',
    'config.ai.confirmDestination':
      '新しいホスト（{0}）へ API キーを登録します。送信先 URL に誤りがないか確認してください。',
    'config.ai.error.key-required': 'APIキーを入力してください。',
    'config.ai.error.no-proxy': 'Kintone AI では Proxy 設定は不要です。',
    'config.ai.error.model-required': 'モデルIDを入力してください。',
    'config.ai.error.invalid-model': 'モデルIDに使用できない文字が含まれています。',
    'config.ai.error.invalid-base-url':
      'ベースURLは https:// から始まる有効なURLを指定してください。',
    'config.ai.error.azure-resource-required': 'Azure リソース名を正しく入力してください。',
    'config.ai.error.azure-deployment-required': 'Azure デプロイ名を正しく入力してください。',
    'config.ai.error.invalid-azure-api-version': 'Azure APIバージョンの形式が不正です。',
    'config.ai.error.kintone-vision-unsupported':
      'Kintone AI は現在画像・AI-OCRに未対応のため保存できません。別のプロバイダーを選択してください。',
    'config.ai.error.proxy':
      'Proxy設定（APIキー）の保存に失敗しました。アプリ管理権限を確認してください。',

    // 接続テスト
    'config.check.ai': '接続・Visionテスト',
    'config.check.busy': 'テスト中...',
    'config.check.enterKey': 'テストするにはAPIキーを入力してください。',
    'config.check.confirm':
      '設定中のエンドポイント（{0} / モデル: {1}）へ最小のテスト画像を送信し、接続とVision対応を確認します。',
    'config.check.kintoneConfirm': 'Kintone AI（モデル: {0}）で疎通テストを実行します。',
    'config.check.aiSuccess': '接続および画像（Vision）入力の確認に成功しました。',

    // 共通設定: メモ
    'config.common.section.basic': '共通メモ',
    'config.common.description.memo': 'プラグイン全体に関する管理用メモを記述できます。',
    'config.common.memo.label': '共通メモ',

    // 条件設定: 基本
    'config.form.section.basic': '基本設定',
    'config.form.description.basic':
      'このAI-OCR設定の識別名と、画面に表示するボタン名を設定します。',
    'config.condition.memo.label': '条件名（管理用メモ）',
    'config.condition.memo.placeholder': '例: 請求書読み取り',
    'config.condition.buttonLabel.label': 'ボタン・見出しラベル',
    'config.condition.buttonLabel.help': '空の場合は条件名または「AI-OCR読み取り」を表示します。',

    // 条件設定: 実行モード
    'config.form.section.mode': '抽出モード・対象フィールド',
    'config.form.description.mode':
      '値を埋める対象を事前に指定するか、AIがアプリのフォーム構成を見て自動判定するかを選択します。',
    'config.condition.executionMode.label': '実行モード',
    'config.condition.executionMode.auto': '自動マッピング（AIが適切なフィールドを判定）',
    'config.condition.executionMode.specified': '指定フィールド抽出（対象フィールドを明示指定）',
    'config.condition.auto.includeSubtables': 'サブテーブル（明細行）も自動マッピング対象に含める',
    'config.condition.auto.excludedFields': '自動入力から除外するフィールド',
    'config.condition.auto.excludedFields.placeholder': '除外したいフィールドを選択（任意）',
    'config.condition.auto.help':
      '自動マッピングモードでは、アプリのフィールド名・型・選択肢をAIへ渡し、文書の内容から該当するフィールドへ自動で割り当てます。',
    'config.condition.specified.fieldsTitle': '抽出対象フィールド',
    'config.condition.specified.fieldLabel': '入力先フィールド',
    'config.condition.specified.fieldPlaceholder': 'フィールドを選択',
    'config.condition.specified.instructionLabel': '抽出ヒント（任意）',
    'config.condition.specified.instructionPlaceholder': '例: 税込合計金額を数値のみ抽出',
    'config.condition.specified.addField': 'フィールドを追加',
    'config.condition.specified.subtablesTitle': '抽出対象サブテーブル（明細行）',
    'config.condition.specified.subtableLabel': '対象サブテーブル',
    'config.condition.specified.subtablePlaceholder': 'サブテーブルを選択',
    'config.condition.specified.subtableInstruction': 'テーブル抽出ヒント（任意）',
    'config.condition.specified.subtableInstructionPlaceholder':
      '例: 品目・数量・単価の明細行を全件抽出',
    'config.condition.specified.columnLabel': '列フィールド',
    'config.condition.specified.columnPlaceholder': 'テーブル内の列を選択',
    'config.condition.specified.addColumn': '列を追加',
    'config.condition.specified.addSubtable': 'サブテーブルを追加',
    'config.condition.specified.remove': '削除',
    'config.condition.specified.emptyWarning':
      '指定フィールド抽出モードでは、抽出対象フィールドまたはサブテーブル列を1つ以上設定してください。',

    // 条件設定: 実行トリガー・配置
    'config.form.section.trigger': '実行画面・ファイル添付設定',
    'config.form.description.trigger':
      'レコード作成・編集画面や詳細画面、モバイル画面でのAI-OCR起動方法を設定します。',
    'config.condition.enableOnCreateEdit': 'レコード作成・編集画面で実行する（専用ドロップゾーン）',
    'config.condition.createEditPlacement': '作成・編集画面の配置場所',
    'config.condition.placement.header':
      '自動配置（詳細/モバイルはヘッダー、PC作成・編集は画面右下にフローティング表示）',
    'config.condition.placement.space': 'スペースフィールド',
    'config.condition.spaceId': 'スペース要素ID',
    'config.condition.spaceId.placeholder': '例: ai_ocr_space',
    'config.condition.autoAttachField': '保存後に元のファイルを自動添付するフィールド（任意）',
    'config.condition.autoAttachField.placeholder': '自動添付しない（選択で有効化）',
    'config.condition.autoAttachField.help':
      '指定すると、作成・編集画面で読み取ったファイルをレコード保存成功後に自動でこの添付ファイルフィールドへ添付します。',
    'config.condition.enableOnDetail':
      'レコード詳細画面で実行する（添付ファイルフィールドから読み取り）',
    'config.condition.detailSourceField': '読み取り元の添付ファイルフィールド',
    'config.condition.detailSourceField.placeholder': 'レコード内の添付ファイルから選択（既定）',
    'config.condition.detailPlacement': '詳細画面の配置場所',
    'config.condition.enableOnMobile': 'モバイル画面にも対応する',
    'config.condition.noTriggerWarning':
      '作成・編集画面と詳細画面の少なくとも一方を有効にしてください。',

    // 条件設定: 反映ルール・プロンプト
    'config.form.section.behavior': '反映ルール・追加プロンプト',
    'config.form.description.behavior': '抽出結果の確認手順や既存値の上書き方針を設定します。',
    'config.condition.requireConfirmation': '反映前にプレビュー確認ダイアログを表示する',
    'config.condition.overwritePolicy': '既存値があるフィールドの扱い',
    'config.condition.overwritePolicy.empty-only': '空欄のフィールドのみ埋める（既存値を保護）',
    'config.condition.overwritePolicy.overwrite': '既存値があっても抽出結果で上書きする',
    'config.condition.subtablePolicy': 'サブテーブルの反映方法',
    'config.condition.subtablePolicy.replace': '既存行を置き換える',
    'config.condition.subtablePolicy.append': '既存行の末尾に追加する',
    'config.condition.customPrompt': 'この条件固有の抽出指示（任意）',
    'config.condition.customPrompt.placeholder':
      '例: 日本の請求書を読み取ります。適格請求書発行事業者登録番号（T+13桁）も抽出してください。',

    // フッター
    'config.footer.moreActions': 'その他の操作',
    'config.footer.export': '設定をエクスポート',
    'config.footer.import': '設定をインポート',
    'config.footer.reset': '設定を初期化',
    'config.footer.resetTitle': '設定を初期化しますか？',
    'config.footer.resetMessage':
      '現在の設定がすべて初期状態に戻ります（保存するまで確定されません）。',
    'config.footer.resetConfirm': '初期化する',

    // 実行画面（デスクトップ / モバイル）
    'desktop.common.cancel': 'キャンセル',
    'desktop.common.close': '閉じる',
    'desktop.common.apply': '選択項目を反映',
    'desktop.common.run': 'AI-OCRを実行',
    'desktop.common.defaultLabel': 'AI-OCR読み取り',
    'desktop.dropzone.title': 'ファイルをドロップ、または選択してAI-OCR実行',
    'desktop.dropzone.subtitle': '画像（PNG / JPEG / WebP）および PDF に対応しています',
    'desktop.dropzone.selectFile': 'ファイルを選択',
    'desktop.dropzone.running': 'AI-OCRで読み取り中...',
    'desktop.dropzone.cancel': '中断',
    'desktop.dropzone.pendingAttach': '保存時に「{0}」へ自動添付予定: {1}',
    'desktop.detail.button': '添付ファイルからAI-OCR実行',
    'desktop.detail.selectFileTitle': 'AI-OCRで読み取るファイルを選択',
    'desktop.detail.selectFileDescription':
      'レコードに添付されている画像・PDFファイルを選択してください。',
    'desktop.detail.noFiles': '読み取り可能な画像またはPDFファイルが添付されていません。',
    'desktop.detail.updating': 'レコードを更新中...',
    'desktop.detail.updated':
      '{0}件のフィールドをAI-OCR結果で更新しました。画面を再読み込みします。',
    'desktop.applied.success': '{0}件のフィールドにAI-OCR結果を反映しました。',
    'desktop.applied.empty': '反映対象となる抽出値が見つかりませんでした。',
    'desktop.applied.skippedExisting': '既存値保護のため{0}件のフィールドをスキップしました。',
    'desktop.autoAttach.success': '読み取り元ファイルを添付ファイルフィールドへ自動添付しました。',
    'desktop.autoAttach.failed':
      'レコードは保存されましたが、ファイルの自動添付に失敗しました。手動で添付してください。',

    // プレビュー確認ダイアログ
    'desktop.preview.title': 'AI-OCR 抽出結果の確認',
    'desktop.preview.description':
      '反映したい項目にチェックを入れて「選択項目を反映」を押してください。',
    'desktop.preview.file': '対象ファイル: {0}',
    'desktop.preview.selectAll': 'すべて選択',
    'desktop.preview.deselectAll': 'すべて解除',
    'desktop.preview.field': 'フィールド',
    'desktop.preview.currentValue': '現在の値',
    'desktop.preview.extractedValue': '抽出された値',
    'desktop.preview.emptyValue': '（空欄）',
    'desktop.preview.keepExistingBadge': '既存値あり',
    'desktop.preview.subtableSummary': '{0}行を抽出（{1}）',
    'desktop.preview.subtableReplace': '既存行を置換',
    'desktop.preview.subtableAppend': '末尾に追加',
    'desktop.preview.noExtractable': '文書から該当するフィールド値を抽出できませんでした。',
    'desktop.preview.notesTitle': 'AIからの補足メモ',

    // エラーメッセージ
    'desktop.error.aiNotConfigured':
      'AI接続設定が完了していません。プラグイン設定画面を確認してください。',
    'desktop.error.unsupportedFileType':
      '対応していないファイル形式です。PNG / JPEG / WebP / GIF / PDF を選択してください。',
    'desktop.error.fileTooLarge':
      'ファイルサイズが大きすぎます（最大 {0} MB）。圧縮または解像度を下げてお試しください。',
    'desktop.error.auth': 'AIプロバイダーの認証に失敗しました。APIキーを確認してください。',
    'desktop.error.rate-limit':
      'AIプロバイダーのレート制限に達しました。少し待ってから再試行してください。',
    'desktop.error.timeout':
      'AI-OCR処理がタイムアウトしました。ファイルサイズを小さくして再試行してください。',
    'desktop.error.network':
      'AIプロバイダーへ接続できませんでした。ネットワークおよびURL設定を確認してください。',
    'desktop.error.aborted': 'AI-OCR処理を中断しました。',
    'desktop.error.not-found':
      '指定されたモデルまたはエンドポイントが見つかりません。設定を確認してください。',
    'desktop.error.bad-request':
      'AIプロバイダーへのリクエストが拒否されました。モデル名やファイル形式を確認してください。',
    'desktop.error.vision-unsupported':
      '指定されたモデルは画像（Vision）入力に対応していません。Vision対応モデルを指定してください。',
    'desktop.error.pdf-unsupported':
      'このプロバイダーまたはモデルはPDFの直接入力に対応していません。画像（PNG/JPEG）に変換してお試しください。',
    'desktop.error.context-length':
      '入力データがモデルの処理上限を超えました。ページ数を減らすか解像度を下げてください。',
    'desktop.error.server':
      'AIプロバイダー側で一時的なサーバーエラーが発生しました。再試行してください。',
    'desktop.error.blocked-request':
      '送信先URLと登録済みProxy設定が一致しないため通信を中止しました。設定画面で保存し直してください。',
    'desktop.error.empty-response': 'AIから有効な応答が得られませんでした。再試行してください。',
    'desktop.error.invalid-json':
      'AIの応答を構造化データとして解釈できませんでした。再試行してください。',
    'desktop.error.file-too-large':
      '送信データがサイズ上限を超えました。解像度を下げるかファイルサイズを小さくしてください。',
    'desktop.error.kintone-unavailable':
      'Kintone AI（APIラボ）がこの環境で利用できません。システム管理設定を確認してください。',
    'desktop.error.kintone-vision-unsupported':
      'Kintone AI は現在画像・AI-OCRに未対応です。別のプロバイダーを設定してください。',
    'desktop.error.kintone-failed': 'Kintone AI の呼び出しに失敗しました。',
    'desktop.error.kintone-output': 'Kintone AI の出力を解釈できませんでした。',
    'desktop.error.unknown': 'AI-OCR処理中に予期しないエラーが発生しました。',
  },
  en: {
    'config.common.section.ai': 'AI Connection Settings',
    'config.common.description.ai':
      'Configure the AI provider and Vision-capable model used for AI-OCR. API keys are stored securely in Kintone plugin proxy settings and are never exposed on runtime pages.',
    'config.common.description.aiKintone':
      'Use built-in Kintone AI (API Lab). No external API key management is required.',
    'config.ai.providerType': 'AI Provider',
    'config.ai.provider.openai': 'OpenAI',
    'config.ai.provider.anthropic': 'Anthropic (Claude)',
    'config.ai.provider.google': 'Google (Gemini)',
    'config.ai.provider.azure-openai': 'Azure OpenAI',
    'config.ai.provider.openrouter': 'OpenRouter',
    'config.ai.provider.custom': 'OpenAI-compatible Custom API',
    'config.ai.provider.kintone': 'Kintone AI (API Lab - Vision not yet supported)',
    'config.ai.provider.kintoneReady': 'Kintone AI (API Lab)',
    'config.ai.model': 'Model ID',
    'config.ai.model.help':
      'Specify a Vision-capable model (e.g. gpt-4.1-mini, claude-sonnet-4-5, gemini-2.5-flash).',
    'config.ai.baseUrl': 'Base URL',
    'config.ai.baseUrl.help':
      'HTTPS base URL of your OpenAI-compatible API (e.g. https://api.example.com/v1).',
    'config.ai.azureResourceName': 'Azure Resource Name',
    'config.ai.azureDeploymentName': 'Azure Deployment Name',
    'config.ai.azureApiVersion': 'API Version (optional)',
    'config.ai.azureApiVersion.help': 'Defaults to v1 when omitted.',
    'config.ai.apiKey': 'API Key',
    'config.ai.apiKey.help':
      'Stored securely in Kintone proxy settings on save. Leave blank to keep the existing key.',
    'config.ai.apiKey.show': 'Show API key',
    'config.ai.apiKey.hide': 'Hide API key',
    'config.ai.adminNotice':
      'Attached images and PDFs are sent to the configured AI provider. Verify your organization policy before processing confidential documents.',
    'config.ai.endpoint': 'Endpoint: {0}',
    'config.ai.key.saved': 'API key is registered',
    'config.ai.key.willSave': 'The entered API key will be registered on save',
    'config.ai.key.reenter': 'The endpoint changed. Please re-enter the API key',
    'config.ai.key.missing': 'API key is not registered',
    'config.ai.kintoneSwitch':
      'Saving will clear the previously registered external API key from proxy settings.',
    'config.ai.kintoneVisionNotice':
      'The current Kintone JavaScript AI API (kintone.ai.generateText) only supports text input and cannot run AI-OCR on images/PDFs yet. This plugin is structured to enable it immediately once Kintone adds Vision support. Please select an external Vision provider for now.',
    'config.ai.pdfNotice':
      'Direct PDF input is natively supported on OpenAI, Anthropic, and Google. For Azure OpenAI, OpenRouter, or Custom APIs, image files (PNG / JPEG / WebP) are recommended if PDF is rejected.',
    'config.ai.advancedTitle': 'Advanced Options',
    'config.ai.advancedSummary': 'Image resize limit & shared system instructions',
    'config.ai.advancedDefault': 'Default',
    'config.ai.advancedChanged': '{0} customized',
    'config.ai.maxImageEdgePx': 'Max Image Edge (px)',
    'config.ai.maxImageEdgePx.help':
      'Large images are resized down to this edge length before sending (512–4096 px, default 2048 px).',
    'config.ai.additionalSystemPrompt': 'Shared Extraction Instructions (optional)',
    'config.ai.additionalSystemPrompt.help':
      'Optional formatting rules applied across all conditions (date format, currency handling, etc.).',
    'config.ai.confirmDestination':
      'Register your API key for a new host ({0}). Please verify the destination URL.',
    'config.ai.error.key-required': 'Please enter an API key.',
    'config.ai.error.no-proxy': 'Proxy settings are not required for Kintone AI.',
    'config.ai.error.model-required': 'Please enter a model ID.',
    'config.ai.error.invalid-model': 'Model ID contains invalid characters.',
    'config.ai.error.invalid-base-url': 'Base URL must be a valid https:// URL.',
    'config.ai.error.azure-resource-required': 'Please enter a valid Azure resource name.',
    'config.ai.error.azure-deployment-required': 'Please enter a valid Azure deployment name.',
    'config.ai.error.invalid-azure-api-version': 'Invalid Azure API version format.',
    'config.ai.error.kintone-vision-unsupported':
      'Kintone AI does not support image/OCR input yet. Please choose another provider.',
    'config.ai.error.proxy': 'Failed to save proxy settings (API key). Check your app permissions.',

    'config.check.ai': 'Test Connection & Vision',
    'config.check.busy': 'Testing...',
    'config.check.enterKey': 'Enter an API key to run the connection test.',
    'config.check.confirm':
      'Send a tiny test image to {0} (model: {1}) to verify connectivity and Vision support.',
    'config.check.kintoneConfirm': 'Run a connectivity test with Kintone AI (model: {0}).',
    'config.check.aiSuccess': 'Connection and Vision input verified successfully.',

    'config.common.section.basic': 'Common Memo',
    'config.common.description.memo': 'Optional notes shared across the plugin.',
    'config.common.memo.label': 'Common memo',

    'config.form.section.basic': 'Basic Settings',
    'config.form.description.basic':
      'Configure the name and button label for this AI-OCR condition.',
    'config.condition.memo.label': 'Condition Name (Memo)',
    'config.condition.memo.placeholder': 'e.g. Invoice OCR',
    'config.condition.buttonLabel.label': 'Button / Header Label',
    'config.condition.buttonLabel.help':
      'Falls back to the condition name or "AI-OCR Scan" if blank.',

    'config.form.section.mode': 'Extraction Mode & Target Fields',
    'config.form.description.mode':
      'Choose whether to extract into explicitly specified fields or let AI automatically match form fields.',
    'config.condition.executionMode.label': 'Execution Mode',
    'config.condition.executionMode.auto': 'Auto-Mapping (AI selects matching fields)',
    'config.condition.executionMode.specified': 'Specified Fields (explicit field mapping)',
    'config.condition.auto.includeSubtables': 'Include subtables (line items) in auto-mapping',
    'config.condition.auto.excludedFields': 'Fields excluded from auto-mapping',
    'config.condition.auto.excludedFields.placeholder': 'Select fields to exclude (optional)',
    'config.condition.auto.help':
      'In auto-mapping mode, the app form schema is shared with the AI so it can automatically match extracted values to appropriate fields.',
    'config.condition.specified.fieldsTitle': 'Target Fields',
    'config.condition.specified.fieldLabel': 'Target Field',
    'config.condition.specified.fieldPlaceholder': 'Select a field',
    'config.condition.specified.instructionLabel': 'Extraction Hint (optional)',
    'config.condition.specified.instructionPlaceholder':
      'e.g. Extract tax-inclusive total as a number',
    'config.condition.specified.addField': 'Add field',
    'config.condition.specified.subtablesTitle': 'Target Subtables (Line Items)',
    'config.condition.specified.subtableLabel': 'Target Subtable',
    'config.condition.specified.subtablePlaceholder': 'Select a subtable',
    'config.condition.specified.subtableInstruction': 'Subtable Hint (optional)',
    'config.condition.specified.subtableInstructionPlaceholder':
      'e.g. Extract all invoice line items',
    'config.condition.specified.columnLabel': 'Column Field',
    'config.condition.specified.columnPlaceholder': 'Select a column',
    'config.condition.specified.addColumn': 'Add column',
    'config.condition.specified.addSubtable': 'Add subtable',
    'config.condition.specified.remove': 'Remove',
    'config.condition.specified.emptyWarning':
      'Specify at least one target field or subtable column in Specified Fields mode.',

    'config.form.section.trigger': 'Trigger & Attachment Settings',
    'config.form.description.trigger':
      'Configure where AI-OCR can be triggered on create/edit, detail, and mobile views.',
    'config.condition.enableOnCreateEdit': 'Enable on Create/Edit pages (dropzone UI)',
    'config.condition.createEditPlacement': 'Create/Edit placement',
    'config.condition.placement.header':
      'Auto placement (Header on Detail/Mobile, Floating bottom-right on PC Create/Edit)',
    'config.condition.placement.space': 'Space field',
    'config.condition.spaceId': 'Space Element ID',
    'config.condition.spaceId.placeholder': 'e.g. ai_ocr_space',
    'config.condition.autoAttachField': 'Auto-attach scanned file after save (optional)',
    'config.condition.autoAttachField.placeholder': 'Do not auto-attach',
    'config.condition.autoAttachField.help':
      'Automatically uploads and attaches the scanned file to this Attachment field after the record is saved.',
    'config.condition.enableOnDetail': 'Enable on Detail pages (scan from Attachment field)',
    'config.condition.detailSourceField': 'Source Attachment Field',
    'config.condition.detailSourceField.placeholder': 'Choose from record attachments (default)',
    'config.condition.detailPlacement': 'Detail placement',
    'config.condition.enableOnMobile': 'Enable on Mobile views',
    'config.condition.noTriggerWarning':
      'Enable at least one of Create/Edit or Detail page triggers.',

    'config.form.section.behavior': 'Apply Rules & Custom Prompt',
    'config.form.description.behavior': 'Configure confirmation dialog and overwrite behavior.',
    'config.condition.requireConfirmation': 'Show preview confirmation dialog before applying',
    'config.condition.overwritePolicy': 'Existing field value handling',
    'config.condition.overwritePolicy.empty-only':
      'Fill empty fields only (preserve existing values)',
    'config.condition.overwritePolicy.overwrite': 'Overwrite existing values with extracted values',
    'config.condition.subtablePolicy': 'Subtable apply mode',
    'config.condition.subtablePolicy.replace': 'Replace existing rows',
    'config.condition.subtablePolicy.append': 'Append to existing rows',
    'config.condition.customPrompt': 'Condition-specific Instructions (optional)',
    'config.condition.customPrompt.placeholder':
      'e.g. Document is a receipt. Normalize dates to YYYY-MM-DD.',

    'config.footer.moreActions': 'More actions',
    'config.footer.export': 'Export settings',
    'config.footer.import': 'Import settings',
    'config.footer.reset': 'Reset settings',
    'config.footer.resetTitle': 'Reset settings?',
    'config.footer.resetMessage':
      'All current settings will be reset to defaults (not saved until you click Save).',
    'config.footer.resetConfirm': 'Reset',

    'desktop.common.cancel': 'Cancel',
    'desktop.common.close': 'Close',
    'desktop.common.apply': 'Apply selected',
    'desktop.common.run': 'Run AI-OCR',
    'desktop.common.defaultLabel': 'AI-OCR Scan',
    'desktop.dropzone.title': 'Drop a file or click to run AI-OCR',
    'desktop.dropzone.subtitle': 'Supports images (PNG / JPEG / WebP) and PDF files',
    'desktop.dropzone.selectFile': 'Choose file',
    'desktop.dropzone.running': 'Running AI-OCR...',
    'desktop.dropzone.cancel': 'Cancel',
    'desktop.dropzone.pendingAttach': 'Will auto-attach to "{0}" on save: {1}',
    'desktop.detail.button': 'Run AI-OCR on Attachment',
    'desktop.detail.selectFileTitle': 'Select Attachment for AI-OCR',
    'desktop.detail.selectFileDescription': 'Select an image or PDF attached to this record.',
    'desktop.detail.noFiles': 'No supported image or PDF attachments were found on this record.',
    'desktop.detail.updating': 'Updating record...',
    'desktop.detail.updated': 'Updated {0} field(s) with AI-OCR results. Reloading page...',
    'desktop.applied.success': 'Applied AI-OCR results to {0} field(s).',
    'desktop.applied.empty': 'No extractable field values were found.',
    'desktop.applied.skippedExisting': 'Skipped {0} field(s) to preserve existing values.',
    'desktop.autoAttach.success': 'Automatically attached the scanned file to the record.',
    'desktop.autoAttach.failed': 'Record was saved, but auto-attaching the source file failed.',

    'desktop.preview.title': 'Review AI-OCR Results',
    'desktop.preview.description': 'Select the fields you want to apply and click Apply.',
    'desktop.preview.file': 'Source file: {0}',
    'desktop.preview.selectAll': 'Select all',
    'desktop.preview.deselectAll': 'Deselect all',
    'desktop.preview.field': 'Field',
    'desktop.preview.currentValue': 'Current value',
    'desktop.preview.extractedValue': 'Extracted value',
    'desktop.preview.emptyValue': '(empty)',
    'desktop.preview.keepExistingBadge': 'Has value',
    'desktop.preview.subtableSummary': '{0} row(s) extracted ({1})',
    'desktop.preview.subtableReplace': 'replace rows',
    'desktop.preview.subtableAppend': 'append rows',
    'desktop.preview.noExtractable':
      'No matching field values could be extracted from the document.',
    'desktop.preview.notesTitle': 'AI Notes',

    'desktop.error.aiNotConfigured':
      'AI connection is not configured. Please check the plugin settings.',
    'desktop.error.unsupportedFileType':
      'Unsupported file type. Please choose PNG, JPEG, WebP, GIF, or PDF.',
    'desktop.error.fileTooLarge':
      'File is too large (max {0} MB). Please compress or reduce resolution.',
    'desktop.error.auth': 'AI authentication failed. Please check your API key.',
    'desktop.error.rate-limit': 'Rate limit exceeded. Please wait and try again.',
    'desktop.error.timeout': 'AI-OCR request timed out. Try a smaller file or lower resolution.',
    'desktop.error.network':
      'Could not reach the AI provider. Check your network and endpoint URL.',
    'desktop.error.aborted': 'AI-OCR was cancelled.',
    'desktop.error.not-found': 'Model or endpoint not found. Please check your settings.',
    'desktop.error.bad-request':
      'The AI provider rejected the request. Check the model and file format.',
    'desktop.error.vision-unsupported': 'The selected model does not support Vision (image) input.',
    'desktop.error.pdf-unsupported':
      'This provider or model does not support direct PDF input. Try converting to PNG/JPEG.',
    'desktop.error.context-length':
      'Input exceeds the model context limit. Reduce pages or image size.',
    'desktop.error.server': 'Temporary AI provider server error. Please try again.',
    'desktop.error.blocked-request':
      'Request blocked because the endpoint does not match saved proxy settings. Please re-save plugin settings.',
    'desktop.error.empty-response': 'The AI returned an empty response. Please try again.',
    'desktop.error.invalid-json':
      'Could not parse structured JSON from the AI response. Please try again.',
    'desktop.error.file-too-large': 'Payload size exceeded the limit. Please use a smaller file.',
    'desktop.error.kintone-unavailable': 'Kintone AI (API Lab) is unavailable in this environment.',
    'desktop.error.kintone-vision-unsupported':
      'Kintone AI does not support Vision / AI-OCR yet. Please configure another provider.',
    'desktop.error.kintone-failed': 'Failed to call Kintone AI.',
    'desktop.error.kintone-output': 'Could not interpret Kintone AI output.',
    'desktop.error.unknown': 'An unexpected error occurred during AI-OCR.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
