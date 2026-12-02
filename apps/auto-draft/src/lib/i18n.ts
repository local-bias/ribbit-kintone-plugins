import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    // 設定画面: 1. 対象画面
    'config.section.screens.title': '対象画面',
    'config.section.screens.description':
      '自動下書き保存を有効にする画面と、レコード再利用時の動作を選択します。',
    'config.field.enableOnCreate.label': 'レコード作成画面で有効にする',
    'config.field.enableOnEdit.label': 'レコード編集画面で有効にする',
    'config.field.enableOnMobile.label': 'モバイル画面でも有効にする',
    'config.field.reuseMode.label': 'レコード再利用時の扱い',
    'config.field.reuseMode.ignore': '対象外にする（推奨：新規作成の下書きと混ざるのを防ぎます）',
    'config.field.reuseMode.separate': '再利用専用のスロットで下書きを保存する',

    // 設定画面: 2. 保存タイミング
    'config.section.timing.title': '保存タイミング',
    'config.section.timing.description':
      '編集中のデータをブラウザ（IndexedDB）へ退避するタイミングを設定します。未変更時は書き込みを行いません。',
    'config.field.autoSaveIntervalSeconds.label': '定期自動保存の間隔（秒）',
    'config.field.autoSaveIntervalSeconds.helper': '3〜300秒の範囲で指定できます（既定: 15秒）',
    'config.field.enableDebounceSave.label': '入力が止まったらすぐ自動保存する（約2秒後）',
    'config.field.enableVisibilitySave.label': 'タブ切替・画面離脱時に即座に退避する',

    // 設定画面: 3. 対象フィールド
    'config.section.fields.title': '対象フィールド',
    'config.section.fields.description':
      '個人情報や機密情報、他プラグインが動的制御するフィールドをブラウザに保存したくない場合に絞り込めます。添付ファイル・計算・システムフィールドは自動で除外されます。',
    'config.field.fieldScopeMode.label': '対象フィールドの指定方式',
    'config.field.fieldScopeMode.exclude':
      'すべてのフィールドを対象にする（指定フィールドのみ除外）',
    'config.field.fieldScopeMode.include': '指定したフィールドのみ対象にする',
    'config.field.targetFieldCodes.excludeLabel': '除外するフィールド',
    'config.field.targetFieldCodes.includeLabel': '下書き保存するフィールド',
    'config.field.targetFieldCodes.placeholder': 'フィールドを選択してください',
    'config.field.enableLookupRefresh.label': 'ルックアップフィールドの復元時に再取得を実行する',

    // 設定画面: 4. 復元動作
    'config.section.restore.title': '復元時の動作',
    'config.section.restore.description':
      '保存済みの下書きが見つかったときの復元方法を選択します。他ユーザーによりレコードが更新されていた場合（リビジョン不一致）は、設定に関わらず安全のため確認UIを表示します。',
    'config.field.restoreMode.label': '復元方式',
    'config.field.restoreMode.banner': '画面上部に復元バナーを表示する（推奨）',
    'config.field.restoreMode.dialog': '確認ダイアログを表示する',
    'config.field.restoreMode.auto': '自動で復元し、通知を表示する',

    // 設定画面: 5. 保存期間・上限
    'config.section.retention.title': '保存期間・容量管理',
    'config.section.retention.description':
      '古い下書きによるブラウザ容量の圧迫を防ぐため、保持期間と最大件数を制限します。',
    'config.field.retentionDays.label': '下書きの保持期間（日）',
    'config.field.retentionDays.helper': '1〜90日の範囲で指定できます（既定: 7日）',
    'config.field.maxDraftsPerApp.label': '1アプリあたりの最大保持件数',
    'config.field.maxDraftsPerApp.helper':
      '5〜500件の範囲で指定できます（超過時は古い下書きから削除・既定: 50件）',

    // 設定画面: 6. 表示設定
    'config.section.display.title': '表示設定',
    'config.section.display.description':
      '編集中ステータスや、レコード一覧画面からの下書き確認機能の表示を切り替えます。',
    'config.field.showStatusBar.label': '編集中に保存ステータスバーを表示する',
    'config.field.showIndexBadge.label': 'レコード一覧画面に下書き件数バッジを表示する',

    // デスクトップ: ステータスバー
    'desktop.status.idle': '自動下書き待機中',
    'desktop.status.paused': '下書きの復元確認待ち',
    'desktop.status.saving': '下書きを保存中…',
    'desktop.status.saved': '下書き保存済み',
    'desktop.status.quotaExceeded': 'ブラウザ容量超過のため自動保存を停止しました',
    'desktop.status.error': '下書き保存に失敗しました',
    'desktop.status.saveNow': '今すぐ保存',
    'desktop.status.deleteCurrent': '削除',
    'desktop.status.openList': '下書き一覧',
    'desktop.status.manualSavedToast': '現在の入力内容を下書き保存しました',
    'desktop.status.manualNoChangesToast': '保存できる入力内容がありません',
    'desktop.status.deletedCurrentToast': 'この画面の下書きを削除しました',

    // デスクトップ: 復元バナー / 確認モーダル
    'desktop.restore.title': '前回の入力途中の下書きが見つかりました',
    'desktop.restore.savedAtLabel': '保存日時',
    'desktop.restore.changedCountLabel': '変更フィールド',
    'desktop.restore.fieldsUnit': '件',
    'desktop.restore.conflictWarning':
      '注意：このレコードは下書き保存後に別のユーザー等によって更新されています（リビジョン {0} → {1}）。復元すると最新の更新内容が上書きされる可能性があります。',
    'desktop.restore.fileNote':
      '※ 添付ファイルフィールドはブラウザ仕様上自動復元されないため、必要に応じて再添付してください。',
    'desktop.restore.button.restore': '下書きを復元する',
    'desktop.restore.button.discard': '破棄して最初から編集',
    'desktop.restore.button.toggleDiff': '変更内容を確認',
    'desktop.restore.button.hideDiff': '変更内容を閉じる',
    'desktop.restore.diff.field': 'フィールド',
    'desktop.restore.diff.current': '現在の値',
    'desktop.restore.diff.draft': '下書きの値',
    'desktop.restore.diff.empty': '（空）',
    'desktop.restore.diff.none': '現在の入力内容との差分はありません。',
    'desktop.restore.toast.restored': '下書きを復元しました（{0}フィールド）',
    'desktop.restore.toast.autoRestored':
      '前回の入力途中の下書きを自動復元しました（{0}フィールド）',
    'desktop.restore.toast.discarded': '保存されていた下書きを破棄しました',
    'desktop.restore.toast.noFieldsApplied': '復元できるフィールドがありませんでした',
    'desktop.restore.toast.restoreFailed':
      '下書きの復元に失敗しました（フィールド設定や権限が変更された可能性があります）',

    // デスクトップ: 一覧バッジ & 下書き管理モーダル
    'desktop.index.badgeLabel': '下書き {0} 件',
    'desktop.modal.title': '保存済みの下書き一覧',
    'desktop.modal.subtitle':
      'このブラウザ・ログインユーザーに保存されている、このアプリの下書きです。',
    'desktop.modal.empty': '保存されている下書きはありません。',
    'desktop.modal.modeCreate': '新規作成',
    'desktop.modal.modeReuse': '再利用',
    'desktop.modal.modeEdit': 'レコード #{0}',
    'desktop.modal.noPreview': '（タイトル未入力）',
    'desktop.modal.open': '開く',
    'desktop.modal.delete': '削除',
    'desktop.modal.clearAll': 'すべて削除',
    'desktop.modal.clearAllConfirm':
      'このアプリに保存されている自分の下書き（{0}件）をすべて削除しますか？',
    'desktop.modal.clearedToast': '{0}件の下書きをすべて削除しました',
    'desktop.modal.close': '閉じる',
  },
  en: {
    // Config: 1. Target screens
    'config.section.screens.title': 'Target Screens',
    'config.section.screens.description':
      'Choose which screens enable auto draft saving and how record reuse is handled.',
    'config.field.enableOnCreate.label': 'Enable on record creation screen',
    'config.field.enableOnEdit.label': 'Enable on record edit screen',
    'config.field.enableOnMobile.label': 'Enable on mobile screens',
    'config.field.reuseMode.label': 'Record reuse behavior',
    'config.field.reuseMode.ignore':
      'Ignore reuse screens (Recommended: avoids mixing with new drafts)',
    'config.field.reuseMode.separate': 'Save into a dedicated reuse draft slot',

    // Config: 2. Timing
    'config.section.timing.title': 'Save Timing',
    'config.section.timing.description':
      'Configure when drafts are persisted to IndexedDB. Unchanged forms are not written.',
    'config.field.autoSaveIntervalSeconds.label': 'Auto-save interval (seconds)',
    'config.field.autoSaveIntervalSeconds.helper': 'Between 3 and 300 seconds (Default: 15)',
    'config.field.enableDebounceSave.label': 'Auto-save shortly after typing pauses (~2s)',
    'config.field.enableVisibilitySave.label':
      'Save immediately when switching tabs or leaving page',

    // Config: 3. Target fields
    'config.section.fields.title': 'Target Fields',
    'config.section.fields.description':
      'Exclude sensitive or dynamically controlled fields from browser storage. Attachment, Calculated, and system fields are skipped automatically.',
    'config.field.fieldScopeMode.label': 'Field selection mode',
    'config.field.fieldScopeMode.exclude': 'All fields (exclude selected fields)',
    'config.field.fieldScopeMode.include': 'Selected fields only',
    'config.field.targetFieldCodes.excludeLabel': 'Fields to exclude',
    'config.field.targetFieldCodes.includeLabel': 'Fields to include',
    'config.field.targetFieldCodes.placeholder': 'Select fields',
    'config.field.enableLookupRefresh.label': 'Trigger Lookup fetch when restoring Lookup fields',

    // Config: 4. Restore behavior
    'config.section.restore.title': 'Restore Behavior',
    'config.section.restore.description':
      'Choose how saved drafts are offered. When another user has updated the record (revision mismatch), confirmation is always shown for safety.',
    'config.field.restoreMode.label': 'Restore mode',
    'config.field.restoreMode.banner': 'Show restore banner at top (Recommended)',
    'config.field.restoreMode.dialog': 'Show confirmation dialog',
    'config.field.restoreMode.auto': 'Restore automatically with notification',

    // Config: 5. Retention & Quota
    'config.section.retention.title': 'Retention & Capacity',
    'config.section.retention.description':
      'Limit retention period and draft count to avoid consuming excess browser storage.',
    'config.field.retentionDays.label': 'Draft retention period (days)',
    'config.field.retentionDays.helper': 'Between 1 and 90 days (Default: 7)',
    'config.field.maxDraftsPerApp.label': 'Max drafts per app',
    'config.field.maxDraftsPerApp.helper':
      'Between 5 and 500 drafts (oldest removed first, Default: 50)',

    // Config: 6. Display
    'config.section.display.title': 'Display Options',
    'config.section.display.description':
      'Toggle the editing status bar and the draft list badge on the record index screen.',
    'config.field.showStatusBar.label': 'Show auto-save status bar while editing',
    'config.field.showIndexBadge.label': 'Show draft count badge on record list view',

    // Desktop: Status bar
    'desktop.status.idle': 'Auto-draft ready',
    'desktop.status.paused': 'Waiting for draft decision',
    'desktop.status.saving': 'Saving draft…',
    'desktop.status.saved': 'Draft saved',
    'desktop.status.quotaExceeded': 'Auto-save paused (browser storage quota exceeded)',
    'desktop.status.error': 'Failed to save draft',
    'desktop.status.saveNow': 'Save now',
    'desktop.status.deleteCurrent': 'Delete',
    'desktop.status.openList': 'Drafts',
    'desktop.status.manualSavedToast': 'Current input saved as a draft',
    'desktop.status.manualNoChangesToast': 'No fields available to save',
    'desktop.status.deletedCurrentToast': 'Draft for this screen has been deleted',

    // Desktop: Restore banner / dialog
    'desktop.restore.title': 'An unsaved draft was found',
    'desktop.restore.savedAtLabel': 'Saved at',
    'desktop.restore.changedCountLabel': 'Changed fields',
    'desktop.restore.fieldsUnit': '',
    'desktop.restore.conflictWarning':
      'Warning: This record was updated after the draft was saved (revision {0} → {1}). Restoring may overwrite newer changes.',
    'desktop.restore.fileNote':
      'Note: Attachment fields cannot be restored automatically due to browser/kintone limitations. Please re-attach files if needed.',
    'desktop.restore.button.restore': 'Restore draft',
    'desktop.restore.button.discard': 'Discard draft',
    'desktop.restore.button.toggleDiff': 'Review changes',
    'desktop.restore.button.hideDiff': 'Hide changes',
    'desktop.restore.diff.field': 'Field',
    'desktop.restore.diff.current': 'Current value',
    'desktop.restore.diff.draft': 'Draft value',
    'desktop.restore.diff.empty': '(empty)',
    'desktop.restore.diff.none': 'No differences from current form values.',
    'desktop.restore.toast.restored': 'Draft restored ({0} fields)',
    'desktop.restore.toast.autoRestored': 'Previous draft was restored automatically ({0} fields)',
    'desktop.restore.toast.discarded': 'Saved draft has been discarded',
    'desktop.restore.toast.noFieldsApplied': 'No fields were restored',
    'desktop.restore.toast.restoreFailed':
      'Failed to restore draft (field settings or permissions may have changed)',

    // Desktop: Index badge & modal
    'desktop.index.badgeLabel': '{0} Drafts',
    'desktop.modal.title': 'Saved Drafts',
    'desktop.modal.subtitle': 'Drafts stored in this browser for your account in this app.',
    'desktop.modal.empty': 'No saved drafts found.',
    'desktop.modal.modeCreate': 'New record',
    'desktop.modal.modeReuse': 'Reuse record',
    'desktop.modal.modeEdit': 'Record #{0}',
    'desktop.modal.noPreview': '(No title)',
    'desktop.modal.open': 'Open',
    'desktop.modal.delete': 'Delete',
    'desktop.modal.clearAll': 'Delete all',
    'desktop.modal.clearAllConfirm': 'Delete all {0} saved drafts for your account in this app?',
    'desktop.modal.clearedToast': 'Deleted {0} drafts',
    'desktop.modal.close': 'Close',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
