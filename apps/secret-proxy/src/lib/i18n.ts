import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.security.banner':
      '秘匿ヘッダー・秘匿パラメータの値は kintone.plugin.app.setProxyConfig により kintone サーバー側へ秘匿保存されます。ブラウザの通信や設定エクスポート JSON には含まれません。',
    'config.restoreError.banner':
      '保存済み設定の読み込みでエラーが発生したため、初期設定を表示しています。このまま保存すると既存設定が上書きされるためご注意ください。',
    'config.sidebar.disabledBadge': '無効',
    'config.sidebar.unset': '未設定',

    'config.form.section.profile': 'プロファイル設定',
    'config.form.description.profile':
      'カスタマイズ JS から window.ribbitSecretProxy.request(profileKey, ...) で呼び出すための識別情報です。',
    'config.condition.enabled.label': 'このプロファイルを有効にする',
    'config.condition.enabled.helper':
      '無効にして保存すると window.ribbitSecretProxy からの呼び出しを停止し、kintone サーバー側に保存されたこのプロファイルのシークレットも消去します（再有効化時はシークレットの再入力が必要です）。',
    'config.condition.profileKey.label': 'プロファイルキー（必須）',
    'config.condition.profileKey.placeholder': '例: openai, slack-webhook',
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
      'https:// のみ対応。クエリ（?）・フラグメント（#）・認証情報（user:pass@）は含められません。ホスト（オリジン）を変更した場合は安全のためシークレットの再入力が必要です。',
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
      'GET / DELETE 時はクエリパラメータ、POST / PUT 時はリクエストボディへ kintone サーバー側で自動付与されます。',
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
      'プラグイン設定または kintone プロキシ設定の保存に失敗しました。URL・権限・登録上限を確認してください。',
    'config.footer.moreActions': 'その他の操作',
    'config.footer.exportConfig': '設定をエクスポート',
    'config.footer.importConfig': '設定をインポート',
    'config.footer.resetConfig': '設定をリセット',
    'config.footer.resetDialogTitle': '設定をリセットしますか？',
    'config.footer.resetDialogMessage':
      '現在のプラグイン設定を初期状態に戻します。この操作は「設定を保存」を押すまで確定されません。',
    'config.footer.resetCancel': 'キャンセル',
    'config.footer.resetConfirm': '初期状態に戻す',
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
      'Secret header and parameter values are stored on kintone servers via kintone.plugin.app.setProxyConfig. They are never exposed to the browser or included in exported config JSON.',
    'config.restoreError.banner':
      'Failed to load saved configuration; showing defaults instead. Saving now will overwrite existing settings.',
    'config.sidebar.disabledBadge': 'Disabled',
    'config.sidebar.unset': 'Not configured',

    'config.form.section.profile': 'Profile Settings',
    'config.form.description.profile':
      'Identifier used when calling window.ribbitSecretProxy.request(profileKey, ...) from JavaScript customizations.',
    'config.condition.enabled.label': 'Enable this profile',
    'config.condition.enabled.helper':
      'Disabling and saving blocks requests via window.ribbitSecretProxy and purges this profile’s secrets from kintone servers (re-entering secrets is required when re-enabling).',
    'config.condition.profileKey.label': 'Profile Key (required)',
    'config.condition.profileKey.placeholder': 'e.g. openai, slack-webhook',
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
      'Only https:// is supported. Query strings (?), fragments (#), and userinfo (user:pass@) are not allowed. Changing the host (origin) requires re-entering secrets.',
    'config.condition.methods.label': 'Allowed HTTP Methods (select at least one)',
    'config.condition.methods.helper':
      'The same secret headers and parameters are registered for every selected method.',

    'config.form.section.secretHeaders': 'Secret Headers (setProxyConfig headers)',
    'config.form.description.secretHeaders':
      'HTTP headers such as Authorization or X-API-Key stored securely on kintone. Leave the value blank for saved entries to keep the existing secret.',
    'config.form.secretHeaders.add': 'Add secret header',
    'config.form.secretHeaders.empty': 'No secret headers configured.',
    'config.form.secretHeaders.keyLabel': 'Header name',
    'config.form.secretHeaders.keyPlaceholder': 'e.g. Authorization, X-API-Key',
    'config.form.secretHeaders.invalidKey': 'Enter a valid HTTP header name.',

    'config.form.section.secretData': 'Secret Parameters (setProxyConfig data)',
    'config.form.description.secretData':
      'Automatically attached by kintone servers as query params (GET / DELETE) or request body (POST / PUT).',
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
      'Failed to save plugin or kintone proxy configuration. Please verify URL, permissions, and limits.',
    'config.footer.moreActions': 'More actions',
    'config.footer.exportConfig': 'Export settings',
    'config.footer.importConfig': 'Import settings',
    'config.footer.resetConfig': 'Reset settings',
    'config.footer.resetDialogTitle': 'Reset settings?',
    'config.footer.resetDialogMessage':
      'Restore all plugin settings to their defaults. Changes will not be persisted until you click Save.',
    'config.footer.resetCancel': 'Cancel',
    'config.footer.resetConfirm': 'Reset to defaults',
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
