import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.common.section.api': '国税庁 Web-API 接続設定',
    'config.common.description.api':
      '国税庁が提供する「法人番号システム Web-API (Ver.4)」および「適格請求書発行事業者公表システム Web-API (Ver.1)」のアプリケーションIDを設定します。インボイスWeb-API対応のアプリケーションIDが1つあれば、両方のAPIを共通して利用できます。',
    'config.common.applicationId.label': '国税庁 アプリケーションID',
    'config.common.applicationId.placeholder': '例: 1234567890123',
    'config.common.useSeparateInvoiceId.label':
      'インボイスWeb-API用に別のアプリケーションIDを指定する',
    'config.common.invoiceApplicationId.label': 'インボイスWeb-API用 アプリケーションID',
    'config.common.enableCorporateApi.label':
      '法人番号システム Web-API を使用する（商号・フリガナ・郵便番号・分割住所・閉鎖情報）',
    'config.common.enableInvoiceApi.label':
      '適格請求書発行事業者（インボイス）Web-API を使用する（登録状況・登録日・個人事業主情報）',
    'config.common.enableCache.label':
      'セッション内キャッシュを有効にする（同一番号の連続再照会を防止）',
    'config.common.securityNotice':
      '国税庁 Web-API はアプリケーションIDを URL クエリパラメータで送信する仕様のため、通常のプラグイン設定領域に保存されます（kintone アプリ利用者は技術的に閲覧可能です）。ID を完全に秘匿したい場合は、下記の「上級者向け: カスタムプロキシ設定」で社内中継サーバーをご利用ください。',
    'config.common.connectionTest.button': '接続テストを実行',
    'config.common.connectionTest.running': '接続テスト中...',
    'config.common.connectionTest.note':
      '公的法人番号（国税庁: 7000012050002）を使用して、現在の入力内容で各 API への疎通を確認します。',
    'config.common.advanced.title': '上級者向け: カスタムプロキシ設定（任意）',
    'config.common.advanced.description':
      '社内中継サーバーや Cloudflare Workers 経由で国税庁 API を呼び出す場合にベース URL を上書きできます。認証ヘッダーの値は kintone.plugin.app.setProxyConfig により秘匿保存されます。',
    'config.common.customCorporateUrl.label': '法人番号 API カスタムベース URL',
    'config.common.customInvoiceUrl.label': 'インボイス API カスタムベース URL',
    'config.common.customProxyHeaderName.label':
      'カスタムプロキシ認証ヘッダー名（例: Authorization）',
    'config.common.customProxyHeaderValue.label': 'カスタムプロキシ認証ヘッダー値（秘匿保存）',
    'config.common.customProxyHeaderValue.savedHint':
      '保存済みの認証ヘッダーがあります。変更する場合のみ新しい値を入力してください。',
    'config.common.credit':
      'このプラグインは、国税庁法人番号システムおよび適格請求書発行事業者公表システムの Web-API 機能を利用して取得した情報をもとに動作しますが、機能・内容については国税庁によって保証されたものではありません。',

    'config.condition.section.basic': '基本設定・トリガー',
    'config.condition.description.basic':
      '番号を入力するフィールドと、国税庁 API へ照会するタイミングを設定します。法人番号・インボイス登録番号に同じフィールドを指定すると「1フィールド兼用モード」として先頭 T の有無を自動判別します。',
    'config.condition.memo.label': '条件名・メモ（任意）',
    'config.condition.memo.placeholder': '例: 取引先基本情報 / 請求先',
    'config.condition.corporateField.label': '法人番号 入力フィールド',
    'config.condition.invoiceField.label': 'インボイス登録番号 入力フィールド',
    'config.condition.triggerOnChange.label': '入力フィールドの値変更時に自動取得する',
    'config.condition.triggerOnButton.label': 'スペースフィールドに「取得」ボタンを配置する',
    'config.condition.buttonSpaceId.label': 'ボタンを配置するスペースの要素ID',
    'config.condition.buttonLabel.label': '取得ボタンのラベル',
    'config.condition.crossLookupInvoice.label':
      '法人番号入力時にインボイスWeb-APIも自動照会して補完する',
    'config.condition.crossLookupCorporate.label':
      'インボイス番号入力時に法人番号Web-APIも自動照会して郵便番号・分割住所等を補完する',

    'config.condition.section.behavior': '入力検証・上書き・警告オプション',
    'config.condition.normalizeInput.label':
      '全角英数字・ハイフン・空白・小文字 t を自動正規化する',
    'config.condition.writeBackNormalized.label': '正規化した番号を入力フィールドへ自動で書き戻す',
    'config.condition.validateCheckDigit.label':
      '法人番号のチェックデジット（13桁モジュラス9）を事前検証する',
    'config.condition.setFieldError.label':
      '形式・チェックデジット不正時に入力フィールドへエラーを表示する',
    'config.condition.overwriteMode.label': '既存値の上書き動作',
    'config.condition.overwriteMode.always': '常に上書きする',
    'config.condition.overwriteMode.emptyOnly': '空欄のフィールドのみ入力する（手入力値を保護）',
    'config.condition.clearOnNotFound.label':
      '番号が空欄または該当なしの場合にマッピング先フィールドをクリアする',
    'config.condition.warnOnInvalidInvoice.label':
      'インボイス未登録・取消済・失効済（予定含む）のときに警告通知を表示する',
    'config.condition.warnOnClosedCorporation.label':
      '登記記録が閉鎖済の法人のときに警告通知を表示する',

    'config.condition.section.format': '取得データのフォーマット設定',
    'config.condition.postCodeFormat.label': '郵便番号の形式',
    'config.condition.postCodeFormat.withHyphen': 'ハイフンあり（例: 471-0826）',
    'config.condition.postCodeFormat.withoutHyphen': 'ハイフンなし（例: 4710826）',
    'config.condition.addressNumberStyle.label': '住所の英数字・ハイフン変換',
    'config.condition.addressNumberStyle.halfWidth': '半角へ変換する（例: トヨタ町1番地）',
    'config.condition.addressNumberStyle.asIs': 'API 応答のまま（全角）',
    'config.condition.fullAddressSeparator.label':
      '結合住所の区切り文字（都道府県・市区町村・番地）',
    'config.condition.fullAddressSeparator.none': '区切りなし',
    'config.condition.fullAddressSeparator.halfSpace': '半角スペース',
    'config.condition.fullAddressSeparator.fullSpace': '全角スペース',
    'config.condition.kanaStyle.label': 'フリガナの文字種',
    'config.condition.kanaStyle.fullWidth': '全角カタカナ（そのまま）',
    'config.condition.kanaStyle.halfWidth': '半角カタカナへ変換',
    'config.condition.kanaNote':
      '※ 国税庁法人番号 Web-API のフリガナには「株式会社」などの法人格は含まれません。',

    'config.condition.section.mappings': '自動入力フィールドマッピング',
    'config.condition.description.mappings':
      '国税庁 API から取得した各項目の出力先フィールドを選択します。必要な項目のみ指定してください。',
    'config.condition.section.statusLabels': 'ステータス出力ラベルのカスタマイズ',
    'config.condition.description.statusLabels':
      'インボイス登録状況・法人ステータス・人格区分を出力する際の文字列を変更できます。既存アプリのドロップダウンやラジオボタンの選択肢名に合わせたい場合に調整してください。',
    'config.condition.statusLabels.reset': 'ラベルを初期値に戻す',
  },
  en: {
    'config.common.section.api': 'NTA Web-API Connection Settings',
    'config.common.description.api':
      'Configure your Application ID for NTA Corporate Number Web-API (Ver.4) and Qualified Invoice Issuer Web-API (Ver.1). An Invoice-enabled Application ID can be shared across both APIs.',
    'config.common.applicationId.label': 'NTA Application ID',
    'config.common.applicationId.placeholder': 'e.g. 1234567890123',
    'config.common.useSeparateInvoiceId.label': 'Use a separate Application ID for Invoice Web-API',
    'config.common.invoiceApplicationId.label': 'Invoice Web-API Application ID',
    'config.common.enableCorporateApi.label':
      'Enable Corporate Number Web-API (name, kana, postal code, split address, closure info)',
    'config.common.enableInvoiceApi.label':
      'Enable Invoice Issuer Web-API (registration status, dates, sole proprietor info)',
    'config.common.enableCache.label': 'Enable in-session cache to avoid duplicate lookups',
    'config.common.securityNotice':
      'NTA Web-APIs require the Application ID as a URL query parameter, so it is stored in standard plugin config (readable by app users). Use Custom Proxy Settings below if you need server-side secret isolation.',
    'config.common.connectionTest.button': 'Test Connection',
    'config.common.connectionTest.running': 'Testing...',
    'config.common.connectionTest.note':
      'Tests connectivity using the public NTA corporate number (7000012050002).',
    'config.common.advanced.title': 'Advanced: Custom Proxy Settings (Optional)',
    'config.common.advanced.description':
      'Override base URLs when routing NTA API requests through an internal proxy or Cloudflare Worker. The auth header value is stored securely via kintone.plugin.app.setProxyConfig.',
    'config.common.customCorporateUrl.label': 'Custom Corporate API Base URL',
    'config.common.customInvoiceUrl.label': 'Custom Invoice API Base URL',
    'config.common.customProxyHeaderName.label':
      'Custom Proxy Auth Header Name (e.g. Authorization)',
    'config.common.customProxyHeaderValue.label':
      'Custom Proxy Auth Header Value (Stored Securely)',
    'config.common.customProxyHeaderValue.savedHint':
      'A secret header value is already saved. Enter a new value only if you want to overwrite it.',
    'config.common.credit':
      'This plugin uses data obtained from NTA Corporate Number Web-API and Qualified Invoice Issuer Web-API, but its functionality and content are not guaranteed by the National Tax Agency of Japan.',

    'config.condition.section.basic': 'Basic Settings & Triggers',
    'config.condition.description.basic':
      'Select input number fields and lookup triggers. Selecting the same field for both enables single-field auto-detection based on the leading "T".',
    'config.condition.memo.label': 'Condition Name / Memo (Optional)',
    'config.condition.memo.placeholder': 'e.g. Customer Master / Billing',
    'config.condition.corporateField.label': 'Corporate Number Input Field',
    'config.condition.invoiceField.label': 'Invoice Number Input Field',
    'config.condition.triggerOnChange.label': 'Auto-lookup on input field value change',
    'config.condition.triggerOnButton.label': 'Place a manual lookup button in a Space element',
    'config.condition.buttonSpaceId.label': 'Target Space Element ID',
    'config.condition.buttonLabel.label': 'Lookup Button Label',
    'config.condition.crossLookupInvoice.label':
      'Also query Invoice Web-API when a Corporate Number is entered',
    'config.condition.crossLookupCorporate.label':
      'Also query Corporate Web-API when an Invoice Number is entered (postal code & split address)',

    'config.condition.section.behavior': 'Validation, Overwrite & Warning Options',
    'config.condition.normalizeInput.label':
      'Normalize full-width characters, hyphens, spaces, and lowercase "t"',
    'config.condition.writeBackNormalized.label': 'Write normalized number back to the input field',
    'config.condition.validateCheckDigit.label':
      'Validate 13-digit corporate number check digit before calling API',
    'config.condition.setFieldError.label': 'Show field error on invalid format or check digit',
    'config.condition.overwriteMode.label': 'Overwrite Behavior',
    'config.condition.overwriteMode.always': 'Always overwrite existing values',
    'config.condition.overwriteMode.emptyOnly': 'Fill empty fields only (preserve manual edits)',
    'config.condition.clearOnNotFound.label':
      'Clear mapped fields when input is emptied or not found',
    'config.condition.warnOnInvalidInvoice.label':
      'Show warning toast when invoice registration is unregistered, disposed, or expired',
    'config.condition.warnOnClosedCorporation.label':
      'Show warning toast when corporate registration is closed',

    'config.condition.section.format': 'Formatting Options',
    'config.condition.postCodeFormat.label': 'Postal Code Format',
    'config.condition.postCodeFormat.withHyphen': 'With hyphen (e.g. 471-0826)',
    'config.condition.postCodeFormat.withoutHyphen': 'Without hyphen (e.g. 4710826)',
    'config.condition.addressNumberStyle.label': 'Address Alphanumeric / Hyphen Style',
    'config.condition.addressNumberStyle.halfWidth': 'Convert to half-width',
    'config.condition.addressNumberStyle.asIs': 'Keep API response as-is',
    'config.condition.fullAddressSeparator.label': 'Combined Address Separator',
    'config.condition.fullAddressSeparator.none': 'None',
    'config.condition.fullAddressSeparator.halfSpace': 'Half-width space',
    'config.condition.fullAddressSeparator.fullSpace': 'Full-width space',
    'config.condition.kanaStyle.label': 'Kana Character Width',
    'config.condition.kanaStyle.fullWidth': 'Full-width Katakana (as-is)',
    'config.condition.kanaStyle.halfWidth': 'Convert to half-width Katakana',
    'config.condition.kanaNote':
      'Note: NTA Corporate Number Web-API furigana excludes corporate type suffixes (such as 株式会社).',

    'config.condition.section.mappings': 'Field Mappings',
    'config.condition.description.mappings':
      'Map NTA Web-API fields to kintone fields. Only configure the fields you need.',
    'config.condition.section.statusLabels': 'Customize Status Labels',
    'config.condition.description.statusLabels':
      'Customize text output for invoice status, corporate status, and entity type to match existing dropdown or radio button options.',
    'config.condition.statusLabels.reset': 'Reset labels to defaults',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
