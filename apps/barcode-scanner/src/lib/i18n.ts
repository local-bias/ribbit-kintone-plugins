import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.section.basic': '基本設定',
    'config.form.description.memo': 'この設定条件を識別するためのメモを入力できます。',
    'config.condition.memo.label': '条件メモ',

    'config.form.section.mode': '読み取った値の使い方',
    'config.form.description.mode':
      '作成・編集画面でフィールドに入力するか、一覧画面で読み取った値と一致するレコードを探して開くかを選びます。',
    'config.condition.mode.input': 'フィールドに入力する（作成・編集画面）',
    'config.condition.mode.search': 'レコードを探して開く（一覧画面）',

    'config.form.section.button': 'ボタンと読み取り',
    'config.form.description.button':
      '画面に置く読み取りボタンの名前と、読み取るコードの種類を設定します。',
    'config.condition.buttonLabel.label': 'ボタンの表示名',
    'config.condition.buttonLabel.placeholder': 'QR・バーコードを読み取る',
    'config.condition.codeKind.label': '読み取るコード',
    'config.condition.codeKind.all': 'QRコードとバーコードの両方',
    'config.condition.codeKind.qr': 'QRコードだけ',
    'config.condition.codeKind.barcode': 'バーコードだけ（JAN・Code128 など）',
    'config.condition.allowManualInput.label':
      '値を手で入力する欄も表示する（カメラが使えないときや、USBのバーコードリーダー用）',

    'config.form.section.placement': 'ボタンの場所',
    'config.form.description.placement':
      'ボタンを置くスペースフィールドを選びます。選ばない場合、スマートフォンでは画面上部に、PCの作成・編集画面では画面右下に表示します。',
    'config.condition.spaceId.label': 'スペースフィールド',

    'config.form.section.targets': '入力先のフィールド',
    'config.form.description.targets':
      '読み取った値を入れるフィールドです。区切り文字を指定すると、値を分けて上から順に入れます。ルックアップのキーを選ぶと、入力後に自動で取得します。',
    'config.condition.target.label': '入力先',
    'config.condition.target.add': '入力先を追加',
    'config.condition.target.remove': '入力先を削除',
    'config.condition.separator.label': '区切り文字（空欄なら分けない）',
    'config.condition.separator.helper':
      'タブは \\t、改行は \\n と入力します。例: カンマで分けるなら ,',

    'config.form.section.search': '一致を調べるフィールド',
    'config.form.description.search':
      '読み取った値と完全に一致するレコードを探します。1件なら詳細画面を開き、複数ならその一覧を表示します。',
    'config.condition.searchField.label': 'フィールド',
    'config.condition.createWhenNotFound.label':
      '見つからなかったとき、値を入れた新しいレコードの作成画面を開けるようにする',

    'desktop.button.default': 'QR・バーコードを読み取る',
    'desktop.dialog.title': 'QR・バーコードの読み取り',
    'desktop.dialog.close': '閉じる',
    'desktop.camera.starting': 'カメラを起動しています…',
    'desktop.camera.hint': 'コードを枠の中に写してください。読み取れると自動で進みます。',
    'desktop.camera.unavailable':
      'この画面ではカメラを直接使えませんでした。「写真を撮って読み取る」を使ってください。',
    'desktop.camera.denied':
      'カメラの使用が許可されていません。ブラウザやアプリの設定でカメラを許可するか、「写真を撮って読み取る」を使ってください。',
    'desktop.camera.notFound': 'カメラが見つかりませんでした。',
    'desktop.photo.button': '写真を撮って読み取る',
    'desktop.photo.reading': '写真を読み取っています…',
    'desktop.photo.notFound':
      '写真からコードを読み取れませんでした。明るい場所で、コードが大きく写るように撮り直してください。',
    'desktop.manual.label': '値を入力',
    'desktop.manual.helper':
      'USBのバーコードリーダーで読み取るか、手で入力して「決定」を押します。',
    'desktop.manual.submit': '決定',
    'desktop.error.decoder': '読み取りの準備に失敗しました',

    'desktop.input.done': '「{0}」を入力しました。',
    'desktop.input.applying': '「{0}」を入力しています…',
    'desktop.input.noRecord': '入力中のレコードを取得できませんでした',
    'desktop.input.notNumber': '{0} は数値でないため入力しませんでした。',
    'desktop.input.unsupported': '{0} には入力できません。',
    'desktop.input.missing': '{0} がフォームにありません。',
    'desktop.input.extra': '入力先より多い {0} 個の値は入れませんでした。',
    'desktop.input.failed': 'フィールドへの入力に失敗しました',

    'desktop.search.searching': '「{0}」を探しています…',
    'desktop.search.missingField': '{0} がフォームにありません',
    'desktop.search.unsupportedField': '{0} は検索できない種類のフィールドです',
    'desktop.search.notFound': '「{0}」と一致するレコードはありませんでした。',
    'desktop.search.create': 'この値で新しく登録する',
    'desktop.search.many': '「{0}」と一致するレコードが {1} 件あります。',
    'desktop.search.more': 'ほかに {0} 件あります。',
    'desktop.search.record': 'レコード {0}',
    'desktop.search.retry': 'もう一度読み取る',
    'desktop.search.failed': 'レコードの検索に失敗しました',
  },
  en: {
    'config.form.section.basic': 'Basic Settings',
    'config.form.description.memo': 'Enter an optional memo to identify this configuration.',
    'config.condition.memo.label': 'Condition memo',

    'config.form.section.mode': 'What to do with the scanned value',
    'config.form.description.mode':
      'Fill in fields on the create/edit screen, or find and open the matching record from the record list.',
    'config.condition.mode.input': 'Fill in fields (create/edit screen)',
    'config.condition.mode.search': 'Find and open a record (record list)',

    'config.form.section.button': 'Button and scanning',
    'config.form.description.button':
      'Set the label of the scan button and which kinds of codes to read.',
    'config.condition.buttonLabel.label': 'Button label',
    'config.condition.buttonLabel.placeholder': 'Scan QR / barcode',
    'config.condition.codeKind.label': 'Codes to read',
    'config.condition.codeKind.all': 'QR codes and barcodes',
    'config.condition.codeKind.qr': 'QR codes only',
    'config.condition.codeKind.barcode': 'Barcodes only (EAN, Code 128, etc.)',
    'config.condition.allowManualInput.label':
      'Also show a box to type the value (for when the camera is unavailable, or for USB barcode readers)',

    'config.form.section.placement': 'Button location',
    'config.form.description.placement':
      'Choose a space field for the button. If none is chosen, the button appears at the top on smartphones and at the bottom right of the create/edit screen on PC.',
    'config.condition.spaceId.label': 'Space field',

    'config.form.section.targets': 'Fields to fill in',
    'config.form.description.targets':
      'Fields that receive the scanned value. With a separator, the value is split and filled in from top to bottom. Lookup key fields fetch automatically after input.',
    'config.condition.target.label': 'Field',
    'config.condition.target.add': 'Add field',
    'config.condition.target.remove': 'Remove field',
    'config.condition.separator.label': 'Separator (leave blank to keep the value whole)',
    'config.condition.separator.helper':
      'Use \\t for a tab and \\n for a line break. Example: , for commas.',

    'config.form.section.search': 'Field to match',
    'config.form.description.search':
      'Finds records whose value exactly matches the scanned value. Opens the record if there is one match, or lists them if there are several.',
    'config.condition.searchField.label': 'Field',
    'config.condition.createWhenNotFound.label':
      'When nothing matches, offer to open the create screen with the value filled in',

    'desktop.button.default': 'Scan QR / barcode',
    'desktop.dialog.title': 'Scan a QR code or barcode',
    'desktop.dialog.close': 'Close',
    'desktop.camera.starting': 'Starting the camera…',
    'desktop.camera.hint': 'Point the camera at the code. It moves on as soon as the code is read.',
    'desktop.camera.unavailable':
      'The camera could not be used directly on this screen. Use "Take a photo to scan" instead.',
    'desktop.camera.denied':
      'Camera access is not allowed. Allow the camera in your browser or app settings, or use "Take a photo to scan".',
    'desktop.camera.notFound': 'No camera was found.',
    'desktop.photo.button': 'Take a photo to scan',
    'desktop.photo.reading': 'Reading the photo…',
    'desktop.photo.notFound':
      'No code could be read from the photo. Retake it in good light with the code filling more of the frame.',
    'desktop.manual.label': 'Enter a value',
    'desktop.manual.helper': 'Scan with a USB barcode reader or type the value, then press OK.',
    'desktop.manual.submit': 'OK',
    'desktop.error.decoder': 'Failed to prepare the scanner',

    'desktop.input.done': 'Filled in "{0}".',
    'desktop.input.applying': 'Filling in "{0}"…',
    'desktop.input.noRecord': 'Could not read the current record',
    'desktop.input.notNumber': '{0} was skipped because the value is not a number.',
    'desktop.input.unsupported': '{0} cannot be filled in.',
    'desktop.input.missing': '{0} is not on the form.',
    'desktop.input.extra': '{0} extra value(s) were not filled in because there are fewer fields.',
    'desktop.input.failed': 'Failed to fill in the fields',

    'desktop.search.searching': 'Searching for "{0}"…',
    'desktop.search.missingField': '{0} is not on the form',
    'desktop.search.unsupportedField': '{0} cannot be searched',
    'desktop.search.notFound': 'No record matches "{0}".',
    'desktop.search.create': 'Create a record with this value',
    'desktop.search.many': '{1} records match "{0}".',
    'desktop.search.more': '{0} more.',
    'desktop.search.record': 'Record {0}',
    'desktop.search.retry': 'Scan again',
    'desktop.search.failed': 'Failed to search records',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
