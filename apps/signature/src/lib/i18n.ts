import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.section.basic': '基本設定',
    'config.form.description.memo':
      'この署名枠を識別するための名称やメモを入力できます（例：お客様署名、担当者確認印）。',
    'config.condition.memo.label': '署名枠の名称（任意）',
    'config.form.section.targetSpace': '署名パッドを設置するスペースフィールド',
    'config.form.description.targetSpace':
      'レコード画面に手書き署名パッドを表示するスペースの要素IDを選択します。フォーム設定でスペースに要素IDを付与してください。',
    'config.form.targetSpace.label': '対象スペース',
    'config.form.targetSpace.empty': '要素IDが設定されたスペースフィールドが見つかりません',
    'config.form.section.targetFileField': '保存先の添付ファイルフィールド',
    'config.form.description.targetFileField':
      '手書き署名画像を保存する添付ファイルフィールドを選択します。',
    'config.form.targetFileField.label': '添付ファイルフィールド',
    'config.form.section.imageFormat': '出力画像フォーマットと画質',
    'config.form.description.imageFormat':
      '保存する署名画像の形式を選択します。WebP や AVIF などの次世代フォーマットにも対応しています（非対応ブラウザでは自動的に互換形式へフォールバックされます）。',
    'config.form.imageFormat.label': '画像形式',
    'config.form.imageFormat.supportHeading': 'このブラウザの変換サポート状況',
    'config.form.imageFormat.supported': 'サポート',
    'config.form.imageFormat.unsupported': '非サポート',
    'config.form.imageQuality.label': '画質（%）',
    'config.form.imageQuality.helper':
      'JPEG / WebP / AVIF 形式での圧縮品質（10〜100）。PNG は可逆圧縮のため対象外です。',
    'config.form.backgroundMode.label': '背景色',
    'config.form.backgroundMode.white': '白背景（帳票・閲覧向け）',
    'config.form.backgroundMode.transparent': '透明背景（重ね合わせ向け）',
    'config.form.backgroundMode.jpegNote':
      'JPEG 形式は透過非対応のため、保存時は自動的に白背景になります。',
    'config.form.section.advanced': '詳細設定',
    'config.form.section.targetEvents': '対象画面とモバイル対応',
    'config.form.description.targetEvents':
      '手書き署名パッドを表示する画面を選択します。作成・編集画面ではレコード保存時に自動で添付ファイルへ反映されます。',
    'config.form.targetEvents.create': 'レコード作成画面',
    'config.form.targetEvents.edit': 'レコード編集画面',
    'config.form.targetEvents.detail': 'レコード詳細画面',
    'config.form.enableOnMobile.label': 'モバイル画面（スマホ・タブレット）でも有効にする',
    'config.form.section.saveMode': '既存添付ファイルの扱いとファイル名',
    'config.form.description.saveMode':
      '保存先の添付ファイルフィールドに既にファイルがある場合の挙動と、保存ファイル名の接頭辞を指定します。',
    'config.form.saveMode.label': '保存方式',
    'config.form.saveMode.append': '既存ファイルに追記（署名履歴を保持）',
    'config.form.saveMode.replace': '既存ファイルを置き換え（最新の署名のみ保持）',
    'config.form.fileNamePrefix.label': 'ファイル名の接頭辞',
    'config.form.fileNamePrefix.helper':
      '例：「signature」→ signature_20261204_103000.webp のように日時付きで保存されます。',
    'config.form.section.padAppearance': '署名パッドの初期設定',
    'config.form.description.padAppearance':
      '署名パッドの初期ペン色・太さ・高さ・案内文を設定します（利用時に画面上でペン色・太さを切り替えることもできます）。',
    'config.form.defaultPenColor.label': '初期ペン色',
    'config.form.defaultPenWidth.label': '初期ペン太さ（px）',
    'config.form.canvasHeight.label': 'キャンバスの高さ（px）',
    'config.form.placeholderText.label': '案内テキスト（任意）',
    'config.form.placeholderText.placeholder': 'ここにご署名ください',
    'config.form.section.hideVanillaFileField': '標準の添付ファイルフィールドの非表示',
    'config.form.description.hideVanillaFileField':
      '有効にすると、作成・編集画面で標準の添付ファイルフィールドを非表示にし、署名パッド経由の添付に統一できます（詳細画面では閲覧用に表示されます）。',
    'config.form.hideVanillaFileField.label':
      '作成・編集画面で標準の添付ファイルフィールドを非表示にする',

    'desktop.pad.defaultTitle': '手書き署名',
    'desktop.pad.defaultPlaceholder': 'ここにご署名ください',
    'desktop.pad.loadingExisting': '保存済みの署名を読み込み中...',
    'desktop.pad.penColor': 'ペン色',
    'desktop.pad.penWidth': '太さ',
    'desktop.pad.widthThin': '細',
    'desktop.pad.widthMedium': '中',
    'desktop.pad.widthThick': '太',
    'desktop.pad.colorBlack': '黒',
    'desktop.pad.colorNavy': '紺',
    'desktop.pad.colorRed': '赤',
    'desktop.pad.undo': '1画戻す',
    'desktop.pad.redo': 'やり直す',
    'desktop.pad.clear': 'クリア',
    'desktop.pad.expand': '拡大して署名',
    'desktop.pad.closeModal': '閉じる',
    'desktop.pad.previewButton': '確認プレビューへ',
    'desktop.pad.backToDraw': '描き直す',
    'desktop.pad.keepPreviousConfirmed': '確定済みの署名に戻る',
    'desktop.pad.saveToRecord': 'レコードに保存',
    'desktop.pad.confirmForSubmit': '署名を確定（保存時に添付）',
    'desktop.pad.saving': '保存中...',
    'desktop.pad.generating': '画像生成中...',
    'desktop.pad.previewTitle': '署名画像の確認プレビュー',
    'desktop.pad.fallbackNotice': 'ブラウザ非対応のため互換形式で生成しました',
    'desktop.pad.confirmedBadge': '確定済み（レコード保存時に添付されます）',
    'desktop.pad.savedBadge': '添付ファイルに保存しました',
    'desktop.pad.existingBadge': '保存済みの署名',
    'desktop.pad.redraw': '描き直す',
    'desktop.pad.newSignature': '新しく署名する',
    'desktop.pad.cancelConfirmed': '取り消す',
    'desktop.pad.reloadHint':
      '標準の添付ファイル表示を最新化する場合は画面を再読み込みしてください。',
    'desktop.pad.reloadButton': '画面を更新',
    'desktop.pad.strokeCount': '画',
    'desktop.submit.unconfirmedError':
      '未確定の手書き署名があります。「確認プレビューへ」から署名を確定するか、クリア／確定済みの署名に戻してからレコードを保存してください。',
    'desktop.toast.savedDetail': '手書き署名を添付ファイルに保存しました。',
    'desktop.toast.savedSubmit': '確定済みの手書き署名を添付ファイルに保存しました。',
    'desktop.toast.confirmed': '署名を確定しました。レコード保存時に自動で添付されます。',
    'desktop.toast.canceled': '確定済みの署名を取り消しました。',
    'desktop.toast.fallback': '指定形式に非対応のブラウザのため、代替形式で変換しました。',
    'desktop.toast.emptySignature': '署名が描かれていません。キャンバスに記入してください。',
    'desktop.toast.saveFailed':
      '署名の保存に失敗しました。権限やネットワーク状態を確認してください。',
    'desktop.toast.conflictError':
      'レコードが別の操作で更新されたため署名を保存できませんでした。画面を再読み込みして再度お試しください。',
    'desktop.toast.fieldNotFound':
      '保存先の添付ファイルフィールドが見つかりません。プラグイン設定を確認してください。',
  },
  en: {
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo':
      'Enter an optional label or memo to identify this signature pad (e.g. Customer Signature).',
    'config.condition.memo.label': 'Signature label (optional)',
    'config.form.section.targetSpace': 'Target Space Field',
    'config.form.description.targetSpace':
      'Select the element ID of the Space field where the handwriting signature pad will be rendered.',
    'config.form.targetSpace.label': 'Target Space',
    'config.form.targetSpace.empty': 'No Space field with an element ID was found',
    'config.form.section.targetFileField': 'Target Attachment Field',
    'config.form.description.targetFileField':
      'Select the Attachment field where the signature image will be saved.',
    'config.form.targetFileField.label': 'Attachment Field',
    'config.form.section.imageFormat': 'Output Image Format & Quality',
    'config.form.description.imageFormat':
      'Choose the output image format. Next-generation formats (WebP and AVIF) are supported with automatic fallback on unsupported browsers.',
    'config.form.imageFormat.label': 'Image Format',
    'config.form.imageFormat.supportHeading': 'Browser encoding support',
    'config.form.imageFormat.supported': 'Supported',
    'config.form.imageFormat.unsupported': 'Unsupported',
    'config.form.imageQuality.label': 'Quality (%)',
    'config.form.imageQuality.helper':
      'Compression quality (10-100) for JPEG / WebP / AVIF. PNG is lossless.',
    'config.form.backgroundMode.label': 'Background',
    'config.form.backgroundMode.white': 'White background (recommended for documents)',
    'config.form.backgroundMode.transparent': 'Transparent background (overlay use)',
    'config.form.backgroundMode.jpegNote':
      'JPEG does not support transparency, so a white background is always applied.',
    'config.form.section.advanced': 'Advanced Settings',
    'config.form.section.targetEvents': 'Target Screens & Mobile Support',
    'config.form.description.targetEvents':
      'Select the screens where the signature pad is enabled. On create/edit screens, confirmed signatures are uploaded automatically when the record is saved.',
    'config.form.targetEvents.create': 'Record Create',
    'config.form.targetEvents.edit': 'Record Edit',
    'config.form.targetEvents.detail': 'Record Detail',
    'config.form.enableOnMobile.label': 'Enable on mobile (smartphones & tablets)',
    'config.form.section.saveMode': 'Existing Attachments & File Name',
    'config.form.description.saveMode':
      'Configure how existing files in the attachment field are handled and the file name prefix.',
    'config.form.saveMode.label': 'Save mode',
    'config.form.saveMode.append': 'Append to existing files (keep history)',
    'config.form.saveMode.replace': 'Replace existing files (keep latest only)',
    'config.form.fileNamePrefix.label': 'File name prefix',
    'config.form.fileNamePrefix.helper':
      'Example: "signature" saves as signature_20261204_103000.webp.',
    'config.form.section.padAppearance': 'Signature Pad Defaults',
    'config.form.description.padAppearance':
      'Configure default pen color, thickness, height, and placeholder text.',
    'config.form.defaultPenColor.label': 'Default pen color',
    'config.form.defaultPenWidth.label': 'Default pen width (px)',
    'config.form.canvasHeight.label': 'Canvas height (px)',
    'config.form.placeholderText.label': 'Placeholder text (optional)',
    'config.form.placeholderText.placeholder': 'Sign here',
    'config.form.section.hideVanillaFileField': 'Hide Standard Attachment Field',
    'config.form.description.hideVanillaFileField':
      'Hide the standard attachment field on create and edit screens so users attach signatures through this pad (remains visible on the detail screen).',
    'config.form.hideVanillaFileField.label':
      'Hide standard attachment field on create/edit screens',

    'desktop.pad.defaultTitle': 'Handwritten Signature',
    'desktop.pad.defaultPlaceholder': 'Sign here',
    'desktop.pad.loadingExisting': 'Loading saved signature...',
    'desktop.pad.penColor': 'Pen color',
    'desktop.pad.penWidth': 'Stroke width',
    'desktop.pad.widthThin': 'Thin',
    'desktop.pad.widthMedium': 'Medium',
    'desktop.pad.widthThick': 'Thick',
    'desktop.pad.colorBlack': 'Black',
    'desktop.pad.colorNavy': 'Navy',
    'desktop.pad.colorRed': 'Red',
    'desktop.pad.undo': 'Undo',
    'desktop.pad.redo': 'Redo',
    'desktop.pad.clear': 'Clear',
    'desktop.pad.expand': 'Expand',
    'desktop.pad.closeModal': 'Close',
    'desktop.pad.previewButton': 'Preview',
    'desktop.pad.backToDraw': 'Redraw',
    'desktop.pad.keepPreviousConfirmed': 'Keep confirmed signature',
    'desktop.pad.saveToRecord': 'Save to Record',
    'desktop.pad.confirmForSubmit': 'Confirm (Attach on Save)',
    'desktop.pad.saving': 'Saving...',
    'desktop.pad.generating': 'Generating...',
    'desktop.pad.previewTitle': 'Signature Preview',
    'desktop.pad.fallbackNotice': 'Generated in a compatible fallback format for this browser',
    'desktop.pad.confirmedBadge': 'Confirmed (will attach when record is saved)',
    'desktop.pad.savedBadge': 'Saved to attachment field',
    'desktop.pad.existingBadge': 'Saved signature',
    'desktop.pad.redraw': 'Redraw',
    'desktop.pad.newSignature': 'New signature',
    'desktop.pad.cancelConfirmed': 'Cancel',
    'desktop.pad.reloadHint': 'Reload the page to refresh the standard attachment field display.',
    'desktop.pad.reloadButton': 'Reload',
    'desktop.pad.strokeCount': 'strokes',
    'desktop.submit.unconfirmedError':
      'You have an unconfirmed signature. Confirm it via Preview, clear the canvas, or return to the confirmed signature before saving the record.',
    'desktop.toast.savedDetail': 'Signature saved to the attachment field.',
    'desktop.toast.savedSubmit': 'Confirmed signatures have been attached to the record.',
    'desktop.toast.confirmed': 'Signature confirmed. It will be uploaded when you save the record.',
    'desktop.toast.canceled': 'Confirmed signature was cleared.',
    'desktop.toast.fallback':
      'This browser does not support the requested format; converted using a fallback format.',
    'desktop.toast.emptySignature': 'Please draw your signature first.',
    'desktop.toast.saveFailed':
      'Failed to save signature. Please check permissions and network connectivity.',
    'desktop.toast.conflictError':
      'The record was updated elsewhere. Reload the page and save your signature again.',
    'desktop.toast.fieldNotFound':
      'Target attachment field was not found. Please check the plugin settings.',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
