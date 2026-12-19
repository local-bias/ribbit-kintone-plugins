import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.security.banner':
      '秘匿ヘッダー・秘匿パラメータの値は kintone.plugin.app.setProxyConfig により Kintone サーバー側へ保存され、通常設定（getConfig）や設定エクスポート JSON・listProfiles() には含まれません。一方、ベース URL は公開されるため、Slack Incoming Webhook 等のように URL 自体が秘密情報となるサービスは非対応です。また、アプリ利用者に外部 API 実行権限を与えるため、接続先資格情報は最小権限にしてください。',
    'config.restoreError.banner':
      '保存済み設定の読み込みでエラーが発生したため、既存設定の上書きを防ぐ目的で保存をロックしています。設定をリセットするか、正常な設定ファイルをインポートしてから保存してください。',
    'config.sidebar.disabledBadge': '無効',
    'config.sidebar.unset': '未設定',

    'config.form.section.profile': 'プロファイル設定',
    'config.form.description.profile':
      'カスタマイズ JS から window.ribbitSecretProxy.request(profileKey, ...) で呼び出すための識別情報です。',
    'config.condition.enabled.label': 'このプロファイルを有効にする',
    'config.condition.enabled.helper':
      '無効にして保存すると window.ribbitSecretProxy からの呼び出しを停止し、Kintone サーバー側に保存されたこのプロファイルのシークレットも消去します（再有効化時はシークレットの再入力が必要です）。',
    'config.condition.profileKey.label': 'プロファイルキー（必須）',
    'config.condition.profileKey.placeholder': '例: openai, stripe',
    'config.condition.profileKey.helper':
      '半角英数字と . _ - のみ使用できます（64文字以内・重複不可）。',
    'config.condition.memo.label': 'メモ（任意）',
    'config.condition.memo.placeholder': '例: 社内AIチャット用エンドポイント',

    'config.form.section.endpoint': '許可エンドポイント設定（ホワイトリスト）',
    'config.form.description.endpoint':
      'ここで登録した URL（前方一致）と HTTP メソッドに一致するリクエストのみ、window.ribbitSecretProxy からの実行を許可します。',
    'config.condition.urlPrefix.label': '許可するベース URL（必須・https://）',
    'config.condition.urlPrefix.placeholder': 'https://api.example.com/v1',
    'config.condition.urlPrefix.helper':
      'https:// のみ対応。クエリ（?）・フラグメント（#）・認証情報（user:pass@）、および URL 自体に秘密情報を含む Webhook URL 等は登録できません。同一 HTTP メソッドで前方一致が重なる URL の併用は不可です。ホスト（オリジン）を変更した場合は安全のためシークレットの再入力が必要です。',
    'config.condition.methods.label': '許可する HTTP メソッド（1つ以上選択）',
    'config.condition.methods.helper':
      '選択したすべてのメソッドに対して同じ秘匿ヘッダー・秘匿パラメータが登録されます。',

    'config.form.section.secretHeaders': '秘匿ヘッダー（setProxyConfig headers）',
    'config.form.description.secretHeaders':
      'APIキーや Authorization などの HTTP リクエストヘッダーを秘匿保存します。保存済みの項目は値欄が空のままでも既存値が維持されます。',
    'config.form.secretHeaders.add': '秘匿ヘッダーを追加',
    'config.form.secretHeaders.empty': '秘匿ヘッダーは未登録です。',
    'config.form.secretHeaders.keyLabel': 'ヘッダー名',
    'config.form.secretHeaders.keyPlaceholder': '例: Authorization, X-API-Key',
    'config.form.secretHeaders.invalidKey':
      '有効な HTTP ヘッダー名（半角英数字と記号）を入力してください。',

    'config.form.section.secretData': '秘匿パラメータ（setProxyConfig data）',
    'config.form.description.secretData':
      'GET / DELETE 時はクエリパラメータ、POST / PUT 時はリクエストボディへ Kintone サーバー側で自動付与されます。なお Kintone の仕様上、POST / PUT で秘匿パラメータを付与するにはリクエストボディにプレーンオブジェクトを指定する必要があります（fetch() の文字列ボディ等は不可）。',
    'config.form.secretData.add': '秘匿パラメータを追加',
    'config.form.secretData.empty': '秘匿パラメータは未登録です。',
    'config.form.secretData.keyLabel': 'パラメータ名',
    'config.form.secretData.keyPlaceholder': '例: api_key, token',

    'config.form.secret.valueLabel': 'シークレット値',
    'config.form.secret.valuePlaceholderNew': '秘匿する値を入力',
    'config.form.secret.valuePlaceholderSaved': '保存済み（変更する場合のみ入力）',
    'config.form.secret.savedBadge': '保存済み',
    'config.form.secret.unsavedBadge': '要入力',
    'config.form.secret.toggleVisibility': '値の表示切り替え',
    'config.form.secret.deleteRow': 'この行を削除',

    'config.form.section.snippet': 'カスタマイズ JS 呼び出し例',
    'config.form.description.snippet':
      'PC・モバイルの JavaScript カスタマイズからそのまま呼び出せます（シークレットの値は自動で付与されます）。',
    'config.form.snippet.copy': 'コードをコピー',
    'config.form.snippet.copied': '呼び出しサンプルをコピーしました。',
    'config.form.snippet.copyFailed': 'クリップボードへのコピーに失敗しました。',

    'config.error.saveProxyFailed':
      'プラグイン設定または Kintone プロキシ設定の保存に失敗したため、変更を元に戻しました。URL・権限・登録上限を確認してください。',
    'config.error.snapshotReadFailed':
      '保存前の既存プロキシ設定の読み取りに失敗したため、安全のため保存を中止しました。画面を再読み込みして再試行してください。',
    'config.error.saveProxyInconsistent':
      '設定の保存または復旧処理でタイムアウト・エラーが発生し、通常設定とプロキシ設定に不整合が生じている可能性があります。画面を再読み込みして設定内容とシークレットを再確認・再保存してください。',
    'config.footer.moreActions': 'その他の操作',
    'config.footer.exportConfig': '設定をエクスポート',
    'config.footer.importConfig': '設定をインポート',
    'config.footer.resetConfig': '設定をリセット',
    'config.footer.resetDialogTitle': '設定をリセットしますか？',
    'config.footer.resetDialogMessage':
      '現在のプラグイン設定を初期状態に戻します。この操作は「設定を保存」を押すまで確定されません。',
    'config.footer.resetCancel': 'キャンセル',
    'config.footer.resetConfirm': '初期状態に戻す',
    'config.footer.fullDeleteDialogTitle': '保存済みのシークレットをすべて削除しますか？',
    'config.footer.fullDeleteDialogMessage':
      'このまま保存すると、Kintone サーバーに保存されているすべてのプロキシ設定（シークレット）が削除されます。元に戻すにはシークレット値の再入力が必要です。保存を続行しますか？',
    'config.footer.fullDeleteConfirm': 'すべて削除して保存',
    'config.sidebar.append': '新しい設定',
    'config.sidebar.contextCopy': 'この設定をコピー',
    'config.sidebar.contextPaste': 'コピーした設定を貼り付け',
    'config.sidebar.contextDelete': 'この設定を削除',
    'config.sidebar.dragHandle': 'ドラッグして並べ替え',
    'config.dialog.close': '閉じる',
    'config.condition.deleteButton': 'この設定を削除',
    'config.condition.deleteDialogTitle': 'この設定を削除しますか？',
    'config.condition.deleteDialogMessage':
      '選択中のプロファイル設定を削除します。この操作は「設定を保存」を押すまで確定されません。',
  },
  en: {
    'config.security.banner':
      'Secret header and parameter values are stored on Kintone servers via kintone.plugin.app.setProxyConfig and excluded from getConfig, exported JSON, and listProfiles(). Base URLs are exposed, so services with secret URLs (such as Slack Incoming Webhooks) are not supported. Use least-privilege credentials since app users gain access to invoke configured APIs.',
    'config.restoreError.banner':
      'Failed to load saved configuration. Saving is locked to prevent overwriting existing settings; reset the settings or import a valid configuration file before saving.',
    'config.sidebar.disabledBadge': 'Disabled',
    'config.sidebar.unset': 'Not configured',

    'config.form.section.profile': 'Profile Settings',
    'config.form.description.profile':
      'Identifier used when calling window.ribbitSecretProxy.request(profileKey, ...) from JavaScript customizations.',
    'config.condition.enabled.label': 'Enable this profile',
    'config.condition.enabled.helper':
      'Disabling and saving blocks requests via window.ribbitSecretProxy and purges this profile’s secrets from Kintone servers (re-entering secrets is required when re-enabling).',
    'config.condition.profileKey.label': 'Profile Key (required)',
    'config.condition.profileKey.placeholder': 'e.g. openai, stripe',
    'config.condition.profileKey.helper':
      'Alphanumerics and . _ - only (max 64 chars, must be unique).',
    'config.condition.memo.label': 'Memo (optional)',
    'config.condition.memo.placeholder': 'e.g. Internal AI endpoint',

    'config.form.section.endpoint': 'Allowed Endpoint (Allowlist)',
    'config.form.description.endpoint':
      'Only requests matching a registered URL prefix and HTTP method are allowed through window.ribbitSecretProxy.',
    'config.condition.urlPrefix.label': 'Allowed Base URL (required, https://)',
    'config.condition.urlPrefix.placeholder': 'https://api.example.com/v1',
    'config.condition.urlPrefix.helper':
      'Only https:// is supported. Query strings (?), fragments (#), userinfo (user:pass@), and secret webhook URLs are not allowed. Overlapping URL prefixes for the same HTTP method cannot coexist. Changing the host (origin) requires re-entering secrets.',
    'config.condition.methods.label': 'Allowed HTTP Methods (select at least one)',
    'config.condition.methods.helper':
      'The same secret headers and parameters are registered for every selected method.',

    'config.form.section.secretHeaders': 'Secret Headers (setProxyConfig headers)',
    'config.form.description.secretHeaders':
      'HTTP headers such as Authorization or X-API-Key stored securely on Kintone. Leave the value blank for saved entries to keep the existing secret.',
    'config.form.secretHeaders.add': 'Add secret header',
    'config.form.secretHeaders.empty': 'No secret headers configured.',
    'config.form.secretHeaders.keyLabel': 'Header name',
    'config.form.secretHeaders.keyPlaceholder': 'e.g. Authorization, X-API-Key',
    'config.form.secretHeaders.invalidKey': 'Enter a valid HTTP header name.',

    'config.form.section.secretData': 'Secret Parameters (setProxyConfig data)',
    'config.form.description.secretData':
      'Automatically attached by Kintone servers as query params (GET / DELETE) or request body (POST / PUT). Per Kintone specifications, POST / PUT requests require a plain object body for secret parameters to be attached (string bodies via fetch() are not supported).',
    'config.form.secretData.add': 'Add secret parameter',
    'config.form.secretData.empty': 'No secret parameters configured.',
    'config.form.secretData.keyLabel': 'Parameter key',
    'config.form.secretData.keyPlaceholder': 'e.g. api_key, token',

    'config.form.secret.valueLabel': 'Secret value',
    'config.form.secret.valuePlaceholderNew': 'Enter secret value',
    'config.form.secret.valuePlaceholderSaved': 'Saved (enter only to overwrite)',
    'config.form.secret.savedBadge': 'Saved',
    'config.form.secret.unsavedBadge': 'Required',
    'config.form.secret.toggleVisibility': 'Toggle value visibility',
    'config.form.secret.deleteRow': 'Delete row',

    'config.form.section.snippet': 'Customization JS Usage Example',
    'config.form.description.snippet':
      'Callable from both desktop and mobile JavaScript customizations. Secrets are attached automatically.',
    'config.form.snippet.copy': 'Copy code',
    'config.form.snippet.copied': 'Sample code copied to clipboard.',
    'config.form.snippet.copyFailed': 'Failed to copy to clipboard.',

    'config.error.saveProxyFailed':
      'Failed to save plugin or Kintone proxy configuration; previous proxy settings were restored. Please verify URL, permissions, and limits.',
    'config.error.snapshotReadFailed':
      'Failed to read existing proxy settings before saving; save was aborted to prevent data loss. Reload the page and try again.',
    'config.error.saveProxyInconsistent':
      'A timeout or rollback error occurred while saving, so plugin settings and Kintone proxy settings may be out of sync. Reload the page, verify all profiles and secrets, and save again.',
    'config.footer.moreActions': 'More actions',
    'config.footer.exportConfig': 'Export settings',
    'config.footer.importConfig': 'Import settings',
    'config.footer.resetConfig': 'Reset settings',
    'config.footer.resetDialogTitle': 'Reset settings?',
    'config.footer.resetDialogMessage':
      'Restore all plugin settings to their defaults. Changes will not be persisted until you click Save.',
    'config.footer.resetCancel': 'Cancel',
    'config.footer.resetConfirm': 'Reset to defaults',
    'config.footer.fullDeleteDialogTitle': 'Delete all saved secrets?',
    'config.footer.fullDeleteDialogMessage':
      'Saving now will remove all proxy configurations (secrets) stored on Kintone servers. Re-entering secret values will be required to restore them. Continue saving?',
    'config.footer.fullDeleteConfirm': 'Delete all and save',
    'config.sidebar.append': 'Add profile',
    'config.sidebar.contextCopy': 'Copy this profile',
    'config.sidebar.contextPaste': 'Paste copied profile',
    'config.sidebar.contextDelete': 'Delete this profile',
    'config.sidebar.dragHandle': 'Drag to reorder',
    'config.dialog.close': 'Close',
    'config.condition.deleteButton': 'Delete this profile',
    'config.condition.deleteDialogTitle': 'Delete this profile?',
    'config.condition.deleteDialogMessage':
      'Remove the currently selected profile. Changes will not be persisted until you click Save.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
