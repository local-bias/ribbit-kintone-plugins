import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.notice.title': 'このプラグインについて',
    'config.notice.body':
      '未設定のままでもすべての一覧画面で動作します。出力されるアーカイブは無圧縮の ZIP 形式（SQLite + 添付ファイル）であり、元の kintone のアクセス権は自動継承されません。また、電子帳簿保存法等の法定保存要件は保証対象外です。',
    'config.notice.viewerDescription':
      '出力したアーカイブは専用ビューアー「{0}」を使い、ブラウザ内（外部送信なし）で閲覧・検索できます。',
    'config.notice.viewerLink': '{0} を開く',
    'config.notice.opensInNewTab': '（新しいタブで開きます）',
    'config.form.section.button': '起動ボタンの表示設定',
    'config.form.description.buttonLabel':
      '一覧画面のヘッダーに表示するボタン名です。空欄の場合は「データアーカイブ」と表示されます。',
    'config.form.buttonLabel.label': 'ボタンラベル',
    'config.form.buttonLabel.placeholder': 'データアーカイブ',
    'config.form.description.viewScope':
      '起動ボタンを表示する一覧画面を指定します。特定の一覧のみに限定することもできます。',
    'config.form.viewScope.all': 'すべての一覧画面に表示する',
    'config.form.viewScope.selected': '指定した一覧画面のみに表示する',
    'config.form.viewScope.emptyViews': '表示可能な一覧設定が見つかりませんでした。',
    'config.form.section.access': '表示を許可するユーザー・グループ・組織',
    'config.form.description.access':
      '指定したユーザー・グループ・組織のいずれかに該当する場合のみ起動ボタンを表示します。未指定の場合は全員に表示されます。※これは UI の表示制御であり、kintone 自体のデータ閲覧権限を制限するものではありません。',
    'config.form.access.type': '種別',
    'config.form.access.type.user': 'ユーザー',
    'config.form.access.type.group': 'グループ',
    'config.form.access.type.organization': '組織',
    'config.form.access.label.user': 'ユーザー名',
    'config.form.access.label.group': 'グループ名',
    'config.form.access.label.organization': '組織名',
    'config.form.access.code': 'ログイン名 / コード',
    'config.form.access.fetchFailed': '一覧を取得できなかったためコードを手入力してください',
    'config.form.access.noOptions': '選択可能な候補がありません',
    'config.form.access.unknownCodeSuffix': '（一覧に存在しないコード）',
    'config.form.access.add': '許可対象を追加',
    'config.form.access.deleteTooltip': 'この対象を削除',
    'config.form.access.empty': '未指定（すべてのユーザーに起動ボタンを表示）',
    'config.form.section.defaults': 'エクスポート・探索の既定値',
    'config.form.description.apiCourse':
      '事前確認画面で日次 API リクエスト数の警告を出す基準コースを選択します（スタンダード：10,000回/日、ワイド：100,000回/日）。',
    'config.form.apiCourse.standard': 'スタンダードコース（1アプリあたり 10,000 回/日）',
    'config.form.apiCourse.wide': 'ワイドコース（1アプリあたり 100,000 回/日）',
    'config.form.description.discovery':
      '起点アプリからルックアップ・関連レコード一覧を再帰探索する際の上限既定値です。',
    'config.form.maxDepth.label': '関連探索の最大深度（0〜10）',
    'config.form.maxApps.label': '関連探索の最大アプリ数（1〜50）',
    'config.form.includeAttachments.label': '既定で添付ファイルもアーカイブに含める',
    'config.footer.moreActions': 'その他の操作',
    'config.footer.exportConfig': '設定をエクスポート',
    'config.footer.importConfig': '設定をインポート',
    'config.footer.resetConfig': '設定をリセット',
    'config.footer.resetDialogTitle': '設定をリセットしますか？',
    'config.footer.resetDialogMessage':
      '現在のプラグイン設定を初期状態に戻します。この操作は「設定を保存」を押すまで確定されません。',
    'config.footer.resetCancel': 'キャンセル',
    'config.footer.resetConfirm': '初期状態に戻す',

    'desktop.button.defaultLabel': 'データアーカイブ',
    'desktop.modal.title': 'データアーカイブ作成',
    'desktop.modal.subtitle':
      '業務データを外部サーバーへ送信せず、ブラウザ上でオフライン閲覧可能なアーカイブ（ZIP + SQLite）を生成します。',
    'desktop.step.select': '1. 対象選択',
    'desktop.step.confirm': '2. 事前確認',
    'desktop.step.progress': '3. 取得・生成',
    'desktop.step.done': '4. 完了',
    'desktop.action.close': '閉じる',
    'desktop.action.back': '戻る',
    'desktop.action.nextConfirm': '事前確認へ進む',
    'desktop.action.startExport': '保存先を選んでアーカイブ作成',
    'desktop.action.startExportFallback': 'アーカイブ作成を開始',
    'desktop.action.cancel': '中止する',
    'desktop.action.retryDiscover': '再探索する',
  },
  en: {
    'config.notice.title': 'About this plugin',
    'config.notice.body':
      'Works out of the box without configuration. Archives are exported as plain ZIP files (SQLite + attachments) locally in your browser. Original kintone permissions are not inherited, and statutory record-retention compliance is not guaranteed.',
    'config.notice.viewerDescription':
      'Exported archives can be viewed and searched locally in your browser (without external upload) using {0}.',
    'config.notice.viewerLink': 'Open {0}',
    'config.notice.opensInNewTab': ' (opens in a new tab)',
    'config.form.section.button': 'Launcher Button Settings',
    'config.form.description.buttonLabel':
      'Label displayed on the list view header button. Leave blank to use the default label.',
    'config.form.buttonLabel.label': 'Button label',
    'config.form.buttonLabel.placeholder': 'Data Archive',
    'config.form.description.viewScope': 'Choose which list views display the archive button.',
    'config.form.viewScope.all': 'Show on all list views',
    'config.form.viewScope.selected': 'Show only on selected views',
    'config.form.viewScope.emptyViews': 'No list views were found in this app.',
    'config.form.section.access': 'Allowed Users / Groups / Organizations',
    'config.form.description.access':
      'Display the launcher button only to matching users, groups, or organizations. Leave empty to show to all users. Note: This is a UI visibility filter, not an API access control.',
    'config.form.access.type': 'Type',
    'config.form.access.type.user': 'User',
    'config.form.access.type.group': 'Group',
    'config.form.access.type.organization': 'Organization',
    'config.form.access.label.user': 'User',
    'config.form.access.label.group': 'Group',
    'config.form.access.label.organization': 'Organization',
    'config.form.access.code': 'Login name / Code',
    'config.form.access.fetchFailed': 'Could not fetch directory list; enter the code manually',
    'config.form.access.noOptions': 'No selectable entries found',
    'config.form.access.unknownCodeSuffix': ' (not in directory)',
    'config.form.access.add': 'Add rule',
    'config.form.access.deleteTooltip': 'Remove rule',
    'config.form.access.empty': 'None configured (visible to all users)',
    'config.form.section.defaults': 'Export & Discovery Defaults',
    'config.form.description.apiCourse':
      'Select your kintone plan to calculate daily per-app API request warnings (Standard: 10,000/day, Wide: 100,000/day).',
    'config.form.apiCourse.standard': 'Standard (10,000 requests/app/day)',
    'config.form.apiCourse.wide': 'Wide (100,000 requests/app/day)',
    'config.form.description.discovery':
      'Default recursion limits when discovering related apps via Lookup and Related Records.',
    'config.form.maxDepth.label': 'Max discovery depth (0-10)',
    'config.form.maxApps.label': 'Max discovered apps (1-50)',
    'config.form.includeAttachments.label': 'Include attachment files by default',
    'config.footer.moreActions': 'More actions',
    'config.footer.exportConfig': 'Export settings',
    'config.footer.importConfig': 'Import settings',
    'config.footer.resetConfig': 'Reset settings',
    'config.footer.resetDialogTitle': 'Reset settings?',
    'config.footer.resetDialogMessage':
      'Restore all plugin settings to their defaults. Changes will not be persisted until you click Save.',
    'config.footer.resetCancel': 'Cancel',
    'config.footer.resetConfirm': 'Reset to defaults',

    'desktop.button.defaultLabel': 'Data Archive',
    'desktop.modal.title': 'Create Data Archive',
    'desktop.modal.subtitle':
      'Generate a portable offline archive (ZIP + SQLite) directly in your browser without sending business data to any external server.',
    'desktop.step.select': '1. Select Scope',
    'desktop.step.confirm': '2. Review',
    'desktop.step.progress': '3. Export',
    'desktop.step.done': '4. Complete',
    'desktop.action.close': 'Close',
    'desktop.action.back': 'Back',
    'desktop.action.nextConfirm': 'Review & Confirm',
    'desktop.action.startExport': 'Choose Destination & Export',
    'desktop.action.startExportFallback': 'Start Export',
    'desktop.action.cancel': 'Cancel',
    'desktop.action.retryDiscover': 'Re-scan Relations',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
