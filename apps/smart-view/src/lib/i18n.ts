import { LANGUAGE } from './global';

export const ui = {
  ja: {
    'common.close': '閉じる',
    'common.autocomplete.options.appName': 'アプリ: {0}',
    'common.autocomplete.options.fieldCode': 'コード: {0}',

    'common.loading.retry': '再試行中',
    'common.error.occurred': 'エラーが発生しました',
    'common.error.hints': 'エラー解決のヒント',
    'common.error.retry.title': '処理をリトライ',
    'common.error.retry.description':
      '以下の「リトライ」ボタンをクリックして、処理を再実行してください。',
    'common.error.retry.button': 'リトライ',
    'common.error.latestVersion.title': '最新版のプラグインをインストール',
    'common.error.latestVersion.description1':
      'プラグインの最新版をインストールすることで、問題が解決する可能性があります。',
    'common.error.latestVersion.description2':
      '以下のリンクから最新版のプラグインをダウンロードし、再度インストールしてください。',
    'common.error.latestVersion.button': '最新版をダウンロード',
    'common.error.updateSettings.title': 'プラグイン設定を更新',
    'common.error.updateSettings.description':
      '保存されているプラグイン設定情報が古くなっている可能性があります。以下の手順でプラグイン設定を更新してください。',
    'common.error.updateSettings.steps.1': 'プラグイン設定画面を開く',
    'common.error.updateSettings.steps.2': '設定を変更せず、「保存」 ボタンをクリック',
    'common.error.updateSettings.steps.3': 'アプリを更新',
    'common.error.updateSettings.steps.4': '動作が改善されているか確認',
    'common.error.updateSettings.steps.5': '-- 動作が改善されない場合は加えて以下の手順 --',
    'common.error.updateSettings.steps.6':
      '再度プラグイン設定画面を開き、設定画面右下のリセットボタンをクリック',
    'common.error.updateSettings.steps.7': '必要な設定を行い、「保存」 ボタンをクリック',
    'common.error.updateSettings.steps.8': 'アプリを更新',
    'common.error.updateSettings.steps.9': '動作が改善されているか確認',
    'common.error.inquiry.title': 'お問い合わせ',
    'common.error.inquiry.description':
      '上記全てを試しても解決しない場合、下記のエラー内容を添えて開発者までお問い合わせください。',
    'common.error.inquiry.button': 'お問い合わせ',
    'common.error.pluginId': 'プラグインID',
    'common.error.pluginName': 'プラグイン名',
    'common.error.version': 'バージョン',
    'common.error.errorMessage': 'エラーメッセージ',
    'common.error.unknownError': '不明なエラー',
    'common.error.errorStack': 'エラースタック',
    'common.error.errorDetails': 'エラー詳細',
    'common.config.resetButton.tooltip': 'プラグインの設定をリセット',
    'common.config.resetDialog.title': '設定のリセット',
    'common.config.resetDialog.message':
      'このプラグインの設定を初期状態に戻します。よろしいですか？',
    'common.config.resetDialog.execute': '実行',
    'common.config.resetDialog.cancel': 'キャンセル',
    'common.config.resetSuccess': '設定をリセットしました',

    'common.config.plusOnly': 'この機能は一覧高速検索プラグイン プラスでのみご利用いただけます',
    'common.config.freeEdition.singleInputOnly':
      '無料版では絞り込み検索フォームを１件のみ設定可能です',
    'common.config.freeEdition.singleRuleOnly': '無料版では条件付き書式を１件のみ設定可能です',
    'common.config.freeEdition.singleMinigraphOnly':
      '無料版ではミニグラフを１フィールドのみ設定可能です',

    'common.userType.user': 'ユーザー',
    'common.userType.group': 'グループ',
    'common.userType.organization': '組織',
    'common.userType.userName': 'ユーザー名',
    'common.userType.groupName': 'グループ名',
    'common.userType.organizationName': '組織名',

    'common.tooltip.recordDetail': 'レコード詳細',
    'common.tooltip.recordEdit': 'レコード編集',
    'common.tooltip.recordDelete': 'レコード削除',
    'common.tooltip.lookupCopyField':
      'このフィールドはルックアップフィールドのコピー先に設定されているため、編集できません',
    'common.tooltip.noEditPermission': '編集権限がありません',
    'common.tooltip.add': '追加',
    'common.tooltip.delete': '削除',

    'common.cache.inProgress':
      'キャッシュは進行中です。まだ条件に一致するレコードが存在する可能性があります。',
    'common.rows': '{0}行',
    'common.reload': 'リロード',

    'config.app.root.loading': '画面の描画を待機しています',
    'config.app.config.loading': '設定情報を取得しています',
    'config.app.form.tabs.basic': '基本設定',
    'config.app.form.tabs.appearance': '表示・外観',
    'config.app.form.tabs.operations': 'データ操作',
    'config.app.form.tabs.search': '検索設定',
    'config.app.form.tabs.advanced': '詳細設定',
    'config.app.form.view-id.title': 'テーブルを表示する一覧の設定',
    'config.app.form.view-id.description.1':
      '検索機能を実装する一覧を選択してください。選択できる一覧は表示形式「カスタマイズ」のみです。この設定を変更するには、システム管理権限が必要です。',
    'config.app.form.view-id.label': '一覧の名前',
    'config.app.form.view-id.error.title':
      '一覧の取得に失敗しました。kintoneの設定をご確認ください。',
    'config.app.form.view-fields.title': 'テーブルに表示するフィールドの設定',
    'config.app.form.view-fields.description.1':
      '一覧に表示するフィールドを設定します。検索フォームに入力された値が検索対象とするのは、この設定で選択したフィールドのみです。',
    'config.app.form.view-fields.description.2':
      'ヘッダーの文字幅を下回る表示幅を指定した場合、表示が見切れてしまう可能性があります。表示幅を0に設定した場合、幅は内容に合わせて自動調整されます。',
    'config.app.form.view-fields.fieldCode.label': '対象フィールド',
    'config.app.form.view-fields.width.label': '表示幅',
    'config.app.form.view-fields.tooltip.showDetail': 'このフィールドの詳細設定を開く',
    'config.app.form.view-fields.tooltip.addField': '表示フィールドを追加する',
    'config.app.form.view-fields.tooltip.deleteField': 'この表示フィールドを削除する',
    'config.app.form.view-fields.detailSetting.title': '{0} の詳細設定',
    'config.app.form.view-fields.isEditable.title': '編集画面での表示',
    'config.app.form.view-fields.isEditable.description':
      'スイッチをオフにした場合、編集画面には表示されません。',
    'config.app.form.view-fields.isEditable.label': '編集画面に表示',
    'config.app.form.view-fields.isEditOnly.title': '編集画面にのみ表示',
    'config.app.form.view-fields.isEditOnly.description':
      'この設定を有効にした場合、このフィールドは一覧に表示されず、編集画面のみに表示されます。',
    'config.app.form.view-fields.isEditOnly.label': '編集画面のみに表示する',
    'config.app.form.view-fields.displayName.title': '表示名',
    'config.app.form.view-fields.displayName.description':
      '値を設定した場合、標準のフィールド名ではなく、こちらの値が表示されます。',
    'config.app.form.view-fields.displayName.label': '表示名',
    'config.app.form.view-fields.nowrap.title': '折り返しの設定',
    'config.app.form.view-fields.nowrap.description':
      'フィールドの幅を設定している場合にのみ有効になります。スイッチをオフにした場合、既定の幅に収まらないテキストは折り返されます。スイッチをオンにした場合、テキストは折り返されず、既定の幅に収まらない場合はスクロールバーが表示されます。',
    'config.app.form.view-fields.nowrap.label': 'セル内のテキストを折り返さない',
    'config.app.form.view-fields.maxHeight.title': 'セルの高さ制限',
    'config.app.form.view-fields.maxHeight.description':
      'セルの最大高さを設定します。値を設定した場合、フィールドの値が複数行でもセルの高さは固定され、縦方向のスクロールバーが表示されます。空欄の場合や、指定した値よりも大きいセルが存在する場合、セルの高さは自動的に拡張されます。1行分の高さを下回ることはありません。高さの目安: (行数 x 30) + 16 ピクセル',
    'config.app.form.view-fields.maxHeight.label': '最大高さ（ピクセル）',
    'config.app.form.view-fields.minigraph.title': 'ミニグラフ',
    'config.app.form.view-fields.minigraph.description':
      'サブテーブルをテーブルとしてではなく、簡易的なグラフとして表示します。',
    'config.app.form.view-fields.minigraph.label': 'ミニグラフを表示する',
    'config.app.form.view-fields.minigraph.graphType.label': 'グラフの種類',
    'config.app.form.view-fields.minigraph.valueField.label': '値として使用するフィールド',
    'config.app.form.view-fields.minigraph.labelField.label': 'ラベルとして使用するフィールド',
    'config.app.form.view-fields.minigraph.graphType.bar': '棒グラフ',
    'config.app.form.view-fields.minigraph.graphType.stackedBar': '積み上げ棒グラフ(横)',
    'config.app.form.view-fields.minigraph.graphType.pie': '円グラフ',
    'config.app.form.view-type.title': '表示タイプの設定',
    'config.app.form.view-type.description.1':
      'レコードをどのような形式で表示するかを設定します。カードタイプを選択した場合、表示するフィールドの中から最初の添付ファイルフィールドが画像用に参照されます。',
    'config.app.form.view-type.label': '表示タイプ',
    'config.app.form.view-type.table': '表形式',
    'config.app.form.view-type.card': 'カード形式',
    'config.app.form.isViewTypeControlEnabled.description':
      'この設定を有効にした場合、一覧の表示タイプを変更することのできるフォームが表示されます。',
    'config.app.form.isViewTypeControlEnabled.label': '一覧から表示タイプを変更可能にする',
    'config.app.form.table-density.title': 'テーブル余白の設定',
    'config.app.form.table-density.description.1':
      'テーブルの余白レイアウトを設定します。標準は十分に余白を設けたモダンなレイアウトで、コンパクトは余白を小さくしてより多くの情報を表示できるレイアウトです。',
    'config.app.form.table-density.label': 'テーブル余白',
    'config.app.form.table-density.default': '標準',
    'config.app.form.table-density.compact': 'コンパクト',
    'config.app.form.isTableDensityControlShown.description':
      'この設定を有効にした場合、一覧上にテーブル余白を切り替えるボタンが表示されます。',
    'config.app.form.isTableDensityControlShown.label': '一覧からテーブル余白を変更可能にする',
    'config.app.form.paginationChunk.label': '1ページあたりの表示件数',
    'config.app.form.isPaginationChunkControlShown.description':
      'この設定を有効にした場合、1ページあたりの表示レコード数を変更することのできるフォームが表示されます。',
    'config.app.form.isPaginationChunkControlShown.label': '一覧から表示件数を変更可能にする',
    'config.app.form.pagination.title': 'ページネーションの設定',
    'config.app.form.pagination.description.1':
      '1ページあたりの表示レコード数を変更することができます。スペックの低い環境では、表示レコード数を減らすことで動作が軽くなる場合があります。',
    'config.app.form.sortCriteria.title': '一覧のソート条件の設定',
    'config.app.form.isViewSortConditionEnabled.description':
      '対象の一覧に設定したソート条件を、プラグインの一覧にも適用するかを設定します。この設定を無効にした場合、プラグインの一覧は必ず新しいレコードから表示されます。',
    'config.app.form.isViewSortConditionEnabled.label': '一覧のソート条件を有効にする',
    'config.app.form.isSortable.title': '項目の並び替えの設定',
    'config.app.form.isSortable.description':
      'この設定を有効にした場合、一覧のヘッダーをクリックすることで、レコードを昇順・降順にソートすることができます。フィールドタイプによって並び替えができない場合があります。',
    'config.app.form.isSortable.label': '項目の並び替えを有効にする',
    'config.app.form.csvExport.title': 'CSVエクスポートの設定',
    'config.app.form.csvExport.description':
      'この設定を有効にした場合、一覧にCSVエクスポートボタンが表示されます。エクスポートされる一覧は、検索フォームに入力された値によって絞り込まれます。kintone標準のCSVエクスポート機能と互換性がない点に注意してください。',
    'config.app.form.isCsvExportEnabled.label': 'CSVエクスポート機能を有効にする',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'CSVダウンロードの制限',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      'アプリ標準の権限設定に加えて、プラグイン独自のCSVダウンロード権限を設定することができます。この設定を有効にすると、指定したユーザー以外はプラグインのCSVダウンロード機能を利用できなくなります。',
    'config.app.form.isCsvDownloaderControlEnabled.label':
      'CSVダウンロードできるユーザーを限定する',
    'config.app.form.csvDownloaders.title': 'CSVダウンロード可能なユーザー',
    'config.app.form.csvDownloaders.description':
      'CSVダウンロードできるユーザーを設定します。指定されたユーザー・グループ・組織のみがプラグインのCSVダウンロード機能を利用できます。',
    'config.app.form.recordCreate.title': '新規レコード追加機能の設定',
    'config.app.form.isRecordCreateReplaced.description':
      'kintone標準の「レコード追加」ボタンを非表示にし、プラグイン独自のボタンに置き換えます。一覧を表示したまま新規追加画面を開き、保存後は即座に一覧に反映されます。また、「連続登録」で直前のレコード値を引き継いだ新規追加が可能になります。',
    'config.app.form.isRecordCreateReplaced.label':
      '標準の「レコード追加」ボタンをプラグイン独自のものに置き換える',
    'config.app.form.editFeatures.title': '編集機能の設定',
    'config.app.form.isEditable.description':
      '一部のフィールドを除き、一覧からレコードの各フィールドを編集できるようになります。編集できるのは、レコードに対して編集権限を持つユーザーのみです。',
    'config.app.form.isEditable.label': '一覧での編集を有効にする',
    'config.app.form.isInlineCellEditingEnabled.description':
      'セルをダブルクリックすることで、対象フィールドのみをインラインで編集できるようになります。この設定は「一覧での編集を有効にする」が有効な場合のみ動作します。',
    'config.app.form.isInlineCellEditingEnabled.label': 'セルのダブルクリックで編集を有効にする',
    'config.app.form.editMode.title': '編集モード',
    'config.app.form.editMode.description':
      '編集ボタン押下時に表示する編集フォームの種類を設定します。「簡易編集」はプラグイン独自のフォームをサイドバーに表示します。「詳細編集」はkintone標準の編集画面を表示します。',
    'config.app.form.editMode.label': '編集モード',
    'config.app.form.editMode.simple': '簡易編集',
    'config.app.form.editMode.detail': '詳細編集',
    'config.app.form.isEditorControlEnabled.title': '編集機能の制限',
    'config.app.form.isEditorControlEnabled.description':
      'アプリ標準の権限設定に加えて、プラグイン独自の編集権限を設定することができます。この設定を有効にすると、指定したユーザー以外はプラグインの編集機能を利用できなくなります。kintone標準の詳細画面での編集には影響ありません。',
    'config.app.form.isEditorControlEnabled.label': '編集できるユーザーを限定する',
    'config.app.form.editors.title': '編集可能なユーザー',
    'config.app.form.editors.description':
      '編集できるユーザーを設定します。指定されたユーザー・グループ・組織のみがプラグインの編集機能を利用できます。kintone標準のレコード編集機能には影響しません。',
    'config.form.user.type.user': 'ユーザー',
    'config.form.user.type.group': 'グループ',
    'config.form.user.type.organization': '組織',
    'config.form.user.label.user': 'ユーザー名',
    'config.form.user.label.group': 'グループ名',
    'config.form.user.label.organization': '組織名',
    'config.form.permission.scope': '許可の範囲',
    'config.app.form.deleteFeatures.title': '削除機能の設定',
    'config.app.form.isDeletable.description':
      '一覧からレコードを削除できるようになります。削除できるのは、レコードに対して削除権限を持つユーザーのみです。',
    'config.app.form.isDeletable.label': '一覧での削除を有効にする',
    'config.app.form.isDeleterControlEnabled.title': '削除機能の制限',
    'config.app.form.isDeleterControlEnabled.description':
      'アプリ標準の権限設定に加えて、プラグイン独自の削除権限を設定することができます。この設定を有効にすると、指定したユーザー以外はプラグインの削除機能を利用できなくなります。kintone標準の削除機能には影響ありません。',
    'config.app.form.isDeleterControlEnabled.label': '削除できるユーザーを限定する',
    'config.app.form.deleters.title': '削除可能なユーザー',
    'config.app.form.deleters.description':
      '削除できるユーザーを設定します。指定されたユーザー・グループ・組織のみがプラグインの削除機能を利用できます。kintone標準のレコード削除機能には影響しません。',
    'config.app.form.bulkUpdate.title': '一括更新機能の設定',
    'config.app.form.isBulkUpdateEnabled.description':
      'フィルターされたレコードに対して、特定のフィールドを一括で更新できるようになります。更新できるのは、レコードに対して編集権限を持つユーザーのみです。',
    'config.app.form.isBulkUpdateEnabled.label': '一括更新機能を有効にする',
    'config.app.form.isBulkUpdaterControlEnabled.title': '一括更新機能の制限',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      'アプリ標準の権限設定に加えて、プラグイン独自の一括更新権限を設定することができます。この設定を有効にすると、指定したユーザー以外はプラグインの一括更新機能を利用できなくなります。',
    'config.app.form.isBulkUpdaterControlEnabled.label': '一括更新できるユーザーを限定する',
    'config.app.form.bulkUpdaters.title': '一括更新可能なユーザー',
    'config.app.form.bulkUpdaters.description':
      '一括更新できるユーザーを設定します。指定されたユーザー・グループ・組織のみがプラグインの一括更新機能を利用できます。',
    'config.app.form.extractedInputs.title': '追加の検索フォーム',
    'config.app.form.extractedInputs.description':
      'プラグイン標準の全フィールドを対象とした検索フォームに加えて、特定のフィールドのみを対象とする検索フォームを追加できます。追加した検索フォームは、全フィールドを対象とする検索フォームと併用できます。',
    'config.app.form.extractedInputs.type.label': '検索タイプ',
    'config.app.form.extractedInputs.type.text': 'テキスト',
    'config.app.form.extractedInputs.type.dropdown': 'ドロップダウン',
    'config.app.form.extractedInputs.type.multiSelect': '複数選択',
    'config.app.form.extractedInputs.type.date': '日付',
    'config.app.form.extractedInputs.type.month': '月',
    'config.app.form.extractedInputs.type.year': '年',
    'config.app.form.extractedInputs.fieldCode.label': '対象フィールド',
    'config.app.form.extractedInputs.tooltip.addField': '表示フィールドを追加する',
    'config.app.form.extractedInputs.tooltip.deleteField': 'この表示フィールドを削除する',
    'config.app.form.extractedInputs.sectionTitle.defaultValue': '初期値',
    'config.app.form.extractedInputs.defaultValue.label': '初期値の種類',
    'config.app.form.extractedInputs.defaultValue.type.none': '初期値なし',
    'config.app.form.extractedInputs.defaultValue.type.static': '固定値',
    'config.app.form.extractedInputs.defaultValue.type.relative': '相対値（現在日時から）',
    'config.app.form.extractedInputs.defaultValue.staticValue.label': '初期値',
    'config.app.form.extractedInputs.defaultValue.staticValues.label':
      '初期値（カンマ区切りで複数指定）',
    'config.app.form.extractedInputs.defaultValue.relativeAmount.label': 'オフセット',
    'config.app.form.extractedInputs.defaultValue.relativeUnit.day': '日',
    'config.app.form.extractedInputs.defaultValue.relativeUnit.month': 'ヶ月',
    'config.app.form.extractedInputs.defaultValue.relativeUnit.year': '年',
    'config.app.form.extractedInputs.defaultValue.relative.help':
      '現在日時を基準に、0で当日・当月・当年、-1で前日・先月・前年になります。',
    'config.app.form.advancedSettings.title': '高度なオプション',
    'config.app.form.fuzzySearch.title': 'あいまい検索の設定',
    'config.app.form.isCaseSensitive.label':
      '絞り込みの際、アルファベットの大文字と小文字を区別する',
    'config.app.form.isKatakanaSensitive.label': '絞り込みの際、カタカナとひらがなを区別する',
    'config.app.form.isHankakuKatakanaSensitive.label':
      '絞り込みの際、半角カナと全角カナを区別する',
    'config.app.form.isZenkakuEisujiSensitive.label':
      '絞り込みの際、全角英数字と半角英数字を区別する',
    'config.app.form.isHebonSensitive.label':
      '絞り込みの際、アルファベット（ローマ字）とかなを区別する',
    'config.app.form.searchSettings.title': '検索設定',
    'config.app.form.isAllFieldsSearchEnabled.label': 'すべてのフィールドを検索対象にする',
    'config.app.form.isAllFieldsSearchEnabled.description':
      'このオプションを有効にすると、表示フィールドとして設定されていないフィールドも検索対象に含まれます。多くのフィールドを持つアプリでは、パフォーマンスが低下する可能性があります。',
    'config.app.form.isViewFieldsControlEnabled.title': '表示フィールドの画面上での制御',
    'config.app.form.isViewFieldsControlEnabled.label':
      '画面上で表示フィールドの追加・削除を可能にする',
    'config.app.form.isViewFieldsControlEnabled.description':
      'このオプションを有効にすると、一覧画面に「表示フィールド設定」ボタンが表示され、ユーザーが表示するフィールドを動的に変更できるようになります。変更は一時的なもので、ページをリロードすると元に戻ります。他のユーザーには影響しません。フィールド数の多いアプリでは、パフォーマンスが低下する可能性があります。',
    'config.app.form.frozenFieldCount.title': '列の固定',
    'config.app.form.frozenFieldCount.description':
      '左端から指定した数のフィールド列を固定します。横スクロール時も固定列は常に表示されます。',
    'config.app.form.frozenFieldCount.label': '固定する列数',
    'config.app.form.frozenFieldCount.none': 'なし',
    'config.app.form.formatRules.title': '条件付き書式',
    'config.app.form.formatRules.description':
      'フィールドの値に基づいて、行またはセルの背景色・文字色を変更するルールを設定します。複数のルールが同じ対象に適用される場合、後のルールが優先されます。先頭、末尾のアイコンを対象とする場合、適用できる書式は背景色のみです。',
    'config.app.form.formatRules.fieldCode.label': '評価対象フィールド',
    'config.app.form.formatRules.add': '条件を追加',
    'config.app.form.formatRules.conditionType.label': '条件',
    'config.app.form.formatRules.conditionType.always': '常に適用',
    'config.app.form.formatRules.conditionType.empty': '空のとき',
    'config.app.form.formatRules.conditionType.full': '空でないとき',
    'config.app.form.formatRules.conditionType.equal': '=（等しい）',
    'config.app.form.formatRules.conditionType.notEqual': '≠ （等しくない）',
    'config.app.form.formatRules.conditionType.greater': '次より大きいとき',
    'config.app.form.formatRules.conditionType.less': '次より小さいとき',
    'config.app.form.formatRules.conditionType.includes': '次を含むとき',
    'config.app.form.formatRules.conditionType.notIncludes': '次を含まないとき',
    'config.app.form.formatRules.conditionValue.label': '比較値',
    'config.app.form.formatRules.targetType.label': '適用対象',
    'config.app.form.formatRules.targetType.row': '行全体',
    'config.app.form.formatRules.targetType.cell': '特定のセル',
    'config.app.form.formatRules.targetFieldCode.label': '対象セルのフィールド',
    'config.app.form.formatRules.targetFieldCode.fileIcon': 'ファイルアイコン（先頭列）',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon': '編集・削除アイコン（最終列）',
    'config.app.form.formatRules.backgroundColor.label': '背景色',
    'config.app.form.formatRules.fontColor.label': '文字色',
    'config.app.form.formatRules.conditionType.dateEqual': '=（等しい）',
    'config.app.form.formatRules.conditionType.dateNotEqual': '≠ （等しくない）',
    'config.app.form.formatRules.conditionType.dateBefore': '< （より前）',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': '≦ （以前）',
    'config.app.form.formatRules.conditionType.dateAfter': '> （より後）',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': '≧ （以降）',
    'config.app.form.formatRules.dateValueType.label': '日付の指定方法',
    'config.app.form.formatRules.dateValueType.fixed': '日付を指定',
    'config.app.form.formatRules.dateValueType.relative': '今日から',
    'config.app.form.formatRules.dateValueType.preset': 'プリセットから選択',
    'config.app.form.formatRules.dateValue.label': '日付',
    'config.app.form.formatRules.dateRelativeValue.label': '値',
    'config.app.form.formatRules.dateRelativeUnit.label': '単位',
    'config.app.form.formatRules.dateRelativeUnit.day': '日',
    'config.app.form.formatRules.dateRelativeUnit.month': '月',
    'config.app.form.formatRules.dateRelativeUnit.year': '年',
    'config.app.form.formatRules.datePreset.label': 'プリセット',
    'config.app.form.formatRules.datePreset.today': '今日',
    'config.app.form.formatRules.datePreset.yesterday': '昨日',
    'config.app.form.formatRules.datePreset.tomorrow': '明日',
    'config.app.form.formatRules.datePreset.lastWeek': '先週',
    'config.app.form.formatRules.datePreset.thisWeek': '今週',
    'config.app.form.formatRules.datePreset.nextWeek': '来週',
    'config.app.form.formatRules.datePreset.lastMonth': '先月',
    'config.app.form.formatRules.datePreset.thisMonth': '今月',
    'config.app.form.formatRules.datePreset.nextMonth': '来月',
    'config.app.form.formatRules.datePreset.lastYear': '昨年',
    'config.app.form.formatRules.datePreset.thisYear': '今年',
    'config.app.form.formatRules.datePreset.nextYear': '来年',
    'config.app.form.formatRules.conditionType.selectIncludes': '次のいずれかを含むとき',
    'config.app.form.formatRules.conditionType.selectNotIncludes': '次のいずれも含まないとき',
    'config.app.form.formatRules.selectValues.label': '選択肢',
    'config.app.form.pageTransition.title': 'ページ遷移の設定',
    'config.app.form.isOpenInNewTab.label': 'レコードの詳細画面を新しいタブで開く',
    'config.app.form.recordCache.title': 'キャッシュの設定',
    'config.app.form.recordCache.description':
      'アプリのレコード・フィールド定義・フォームレイアウトをブラウザ内(IndexedDB)にキャッシュし、次回表示時に即座に一覧を表示した上で、裏側で最新の状態に自動同期します。API呼び出し回数と表示速度が改善されます。',
    'config.app.form.isRecordCacheEnabled.label': 'レコードをキャッシュして表示を高速化する',
    'desktop.recordCache.staleWarning':
      '表示内容が古い可能性があります。最新の状態を確認するには再読み込みしてください。',
    'config.app.form.joinConditions.title': 'JOIN - 他アプリのレコードを参照・更新する',
    'config.app.form.joinConditions.description':
      '特定のキーを基準に、他のアプリのレコードを参照・更新することができます。結合設定を追加にすると、「テーブルに表示するフィールドの設定」で結合したアプリのフィールドを追加することができます。現在のバージョンでは、各レコードについてキー情報に一致した最初のレコードが参照されます。',

    'config.app.form.createViewButton.label': '新しい一覧を作成',
    'config.app.toast.createView': '一覧を作成しました',
    'config.app.toast.createViewFailed': '一覧の作成に失敗しました',
    'config.app.form.importViewFieldsButton.label': 'kintone標準の一覧からインポート',
    'config.app.form.importViewFields.dialog.title': 'フィールド情報をインポートする一覧を選択',

    'config.error.appInfoRetrievalFailedError': 'アプリ情報の取得に失敗しました',
    'config.error.appViewsRetrievalFailedError': 'アプリの一覧情報の取得に失敗しました',
    'config.error.root-not-found': `プラグインのHTMLに、ルート要素が存在しません。プラグイン設定をレンダリングするためには、id="settings"の要素が必要です。`,
    'config.app.sidebar.append-button.label': '新しい設定',
    'config.app.sidebar.label.heading': '設定',
    'config.app.sidebar.label.default': '未設定',
    'config.app.sidebar.toast.delete': '設定情報を削除しました',
    'config.app.sidebar.toast.copy': '設定情報をコピーしました',
    'config.app.sidebar.toast.paste': '設定情報を貼り付けました',
    'config.app.sidebar.toast.paste.failure': '設定情報の形式が正しくありません',
    'config.app.sidebar.toast.paste.error.validation': '設定情報の形式が正しくありません',

    'config.toast.save': '設定を保存しました',
    'config.toast.reset': '設定をリセットしました',
    'config.toast.import': '設定情報をインポートしました',
    'config.toast.export': 'プラグインの設定情報をエクスポートしました',
    'config.error.import':
      '設定情報のインポートに失敗しました、ファイルに誤りがないか確認してください',
    'config.error.export':
      'プラグインの設定情報のエクスポートに失敗しました。プラグイン開発者にお問い合わせください。',
    'config.error.migration.title': '設定情報の読み込みエラー',
    'config.error.migration.description':
      '保存されているプラグイン設定情報の読み込み中にエラーが発生しました。設定が破損しているか、古いバージョンからの移行に失敗した可能性があります。',
    'config.error.migration.errorDetails': 'エラー詳細',
    'config.error.migration.recoverySteps': 'この問題を解決するには、以下の手順を実行してください:',
    'config.error.migration.step1': '「設定をリセット」ボタンをクリックして、設定を初期状態に戻す',
    'config.error.migration.step2': '必要な設定を再度行う',
    'config.error.migration.step3': '「保存」ボタンをクリックして設定を保存する',
    'config.error.migration.resetButton': '設定をリセット',
    'config.error.migration.resetSuccess':
      '設定をリセットしました。必要な設定を行い、保存してください。',
    'config.error.migration.resetFailed':
      '設定のリセットに失敗しました。ページをリロードして再度お試しください。',

    'desktop.app.empty.title': '条件に一致するレコードが見つかりませんでした。',
    'desktop.app.empty.description.1':
      '入力されている検索条件の他、一覧の絞り込み条件も適用されています。',
    'desktop.app.empty.description.2':
      'お探しのレコードが見つからない場合は、絞り込み条件をご確認ください。',
    'config.app.form.hiddenUntilSearched.title': '一覧を開いたときの表示',
    'config.app.form.hiddenUntilSearched.description':
      'このオプションを有効にすると、検索欄または追加の検索フォームに値が入力されるまで、一覧にレコードを表示しません。CSV出力と一括更新も、検索条件が入力されるまでは利用できません。追加の検索フォームに初期値を設定している場合は、初期値で絞り込んだ結果を表示します。表示を省略する機能であり、レコードの閲覧を制限するものではありません。閲覧を制限する場合は、アプリのアクセス権を設定してください。',
    'config.app.form.isHiddenUntilSearched.label': '検索条件が入力されるまでレコードを表示しない',
    'desktop.app.searchPrompt.title': '検索条件を入力してください',
    'desktop.app.searchPrompt.description':
      '検索条件を入力すると、一致するレコードが表示されます。',
    'desktop.app.searchPrompt.loading': '検索結果を準備しています…',
    'desktop.app.searchPrompt.reload':
      '検索に必要なレコードを取得できませんでした。ページを再読み込みしてください。',
    'desktop.app.editor.title': 'レコードを編集',
    'desktop.app.editor.save': '保存',
    'desktop.app.editor.cancel': 'キャンセル',
    'desktop.app.discardConfirm.title': '変更を破棄しますか？',
    'desktop.app.discardConfirm.description': '保存していない内容は失われます。',
    'desktop.app.discardConfirm.continue': '編集を続ける',
    'desktop.app.discardConfirm.discard': '破棄して閉じる',
    'desktop.app.inlineEditor.hint': 'Enter で保存 / Esc でキャンセル',
    'desktop.app.inlineEditor.hintSelect': '外側のクリックで保存 / Esc でキャンセル',
    'desktop.app.inlineEditor.saveFailed':
      '保存できませんでした。値を修正して保存するか、Esc でキャンセルしてください',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter で保存 / Esc でキャンセル',
    'desktop.app.editor.lookup.success': '参照先からデータが取得されました',
    'desktop.app.iframeEditor.loading': '編集画面を読み込んでいます...',
    'desktop.app.iframeEditor.close': '閉じる',
    'desktop.app.iframeCreator.title': 'レコードを新規追加',
    'desktop.app.newRecord.button': '新規レコード追加',
    'desktop.app.toast.recordCreated': 'レコードを追加しました',
    'desktop.app.toast.continuousCreate': '連続登録',
    'desktop.app.toast.recordUpdated': 'レコードを更新しました',
    'desktop.app.toast.partialRecordUpdated':
      'レコードの更新しましたが、{0}件のレコードは更新できませんでした({1})',
    'desktop.app.toast.recordUpdateFailed': 'レコードの更新に失敗しました',
    'desktop.app.toast.recordUpdateFailedWithMessage': 'レコードの更新に失敗しました({0})',
    'desktop.app.toast.recordDeleted': 'レコードを削除しました',
    'desktop.app.toast.recordDeleteFailed': 'レコードの削除に失敗しました',
    'desktop.app.toast.csvExport': 'CSVを出力しました',
    'desktop.app.toast.csvExportFailed': 'CSVの出力に失敗しました',
    'desktop.app.toast.pluginConditionRetrievalError': 'プラグインの設定情報の取得に失敗しました',
    'desktop.app.toast.recordNotFound': '対象レコードが存在しないため、CSVを出力できませんでした。',
    'desktop.app.tooltip.csvExport': '現在の検索条件でCSVファイルを出力します',
    'desktop.app.tableDensity.label': 'テーブル余白',
    'desktop.app.tableDensity.default': '標準レイアウト',
    'desktop.app.tableDensity.compact': 'コンパクトレイアウト',
    'desktop.error.domainCursorCreationLimitReachedError':
      'ご利用中のドメインにおけるカーソルの作成数の上限に達しました。しばらく時間をおいてから再度お試しください。',
    'desktop.error.appInfoRetrievalFailedError': 'アプリ情報の取得に失敗しました',
    'desktop.error.unknownError':
      'エラーが発生しました。しばらく時間をおいてから再度お試しください。',
    'desktop.error.view.title': 'エラーが発生しました',
    'desktop.error.view.reload': 'リロード',
    'desktop.error.view.detailSummary': 'エラーの詳細を表示',
    'desktop.error.invalidFilterEntity.title':
      '一覧の絞り込み条件に、存在しないユーザーが指定されています',
    'desktop.error.invalidFilterEntity.description':
      'この一覧の絞り込み条件に指定されているユーザー・グループ・組織が削除されているため、レコードを取得できませんでした。',
    'desktop.error.invalidFilterEntity.stepsTitle': '対処方法（アプリの管理権限が必要です）',
    'desktop.error.invalidFilterEntity.steps.1':
      'アプリの設定画面を開き、「一覧」からこの一覧の設定を開く',
    'desktop.error.invalidFilterEntity.steps.2':
      '絞り込み条件に指定されているユーザー・グループ・組織を確認する',
    'desktop.error.invalidFilterEntity.steps.3':
      '削除済みのユーザー・グループ・組織を条件から取り除くか、別の条件に変更する',
    'desktop.error.invalidFilterEntity.steps.4': '設定を保存し、アプリを更新する',
    'desktop.error.invalidFilterEntity.note':
      'kintone標準の一覧ではエラーにならないため、条件の不備に気づきにくい点にご注意ください。',

    'desktop.bulkUpdate.title': 'レコードの一括更新',
    'desktop.bulkUpdate.targetRecordsCount': '対象レコード数: {0}件',
    'desktop.bulkUpdate.field': '更新するフィールド',
    'desktop.bulkUpdate.value': '更新する値',
    'desktop.bulkUpdate.valueHint': 'すべての対象レコードがこの値に更新されます',
    'desktop.bulkUpdate.clearValue': '値をクリア',
    'desktop.bulkUpdate.cancel': 'キャンセル',
    'desktop.bulkUpdate.button': '一括更新',
    'desktop.bulkUpdate.success': '{0}件のレコードを更新しました',
    'desktop.bulkUpdate.partialFailureWarning':
      '一部のレコードは更新済みの可能性があります。一覧を再読み込みして最新の状態を確認してください。',
    'desktop.bulkUpdate.notReady':
      'レコードの読み込みが完了するまで一括更新は実行できません。対象件数が確定するまでお待ちください。',
    'desktop.bulkUpdate.reloadRequired':
      '最新のレコードを取得できなかったため、一括更新を実行できません。一覧を再読み込みしてください。',
    'desktop.bulkUpdate.confirmMessage':
      '{0}件のレコードの「{1}」を、次の値に更新します。この操作は元に戻せません。',
    'desktop.bulkUpdate.confirmClearMessage':
      '{0}件のレコードの「{1}」を空にします。この操作は元に戻せません。',
    'desktop.bulkUpdate.confirmButton': '{0}件を更新する',
    'desktop.bulkUpdate.back': '戻る',
    'desktop.bulkUpdate.next': '内容を確認',

    'common.auth.serverError': 'サーバーエラーが発生しました。管理者へお問い合わせください。',
    'common.auth.licenseExpired': 'ライセンスの有効期限が切れています。',
    'common.auth.licenseInvalid': 'ライセンスが無効です',
  },
  en: {
    'common.close': 'Close',
    'common.autocomplete.options.appName': 'App: {0}',
    'common.autocomplete.options.fieldCode': 'Code: {0}',

    'common.loading.retry': 'Retrying',
    'common.error.occurred': 'An error occurred',
    'common.error.hints': 'Troubleshooting hints',
    'common.error.retry.title': 'Retry the process',
    'common.error.retry.description': 'Click the "Retry" button below to re-execute the process.',
    'common.error.retry.button': 'Retry',
    'common.error.latestVersion.title': 'Install the latest version of the plugin',
    'common.error.latestVersion.description1':
      'Installing the latest version of the plugin may resolve the issue.',
    'common.error.latestVersion.description2':
      'Download the latest version from the link below and reinstall it.',
    'common.error.latestVersion.button': 'Download Latest Version',
    'common.error.updateSettings.title': 'Update plugin settings',
    'common.error.updateSettings.description':
      'The saved plugin settings may be outdated. Please update the plugin settings using the following steps.',
    'common.error.updateSettings.steps.1': 'Open the plugin settings screen',
    'common.error.updateSettings.steps.2': 'Click the "Save" button without changing settings',
    'common.error.updateSettings.steps.3': 'Update the app',
    'common.error.updateSettings.steps.4': 'Check if the operation has improved',
    'common.error.updateSettings.steps.5':
      '-- If the operation has not improved, follow these additional steps --',
    'common.error.updateSettings.steps.6':
      'Open the plugin settings screen again and click the reset button at the bottom right of the settings screen',
    'common.error.updateSettings.steps.7': 'Make necessary settings and click the "Save" button',
    'common.error.updateSettings.steps.8': 'Update the app',
    'common.error.updateSettings.steps.9': 'Check if the operation has improved',
    'common.error.inquiry.title': 'Contact',
    'common.error.inquiry.description':
      'If the problem persists after trying all of the above, please contact the developer with the error details below.',
    'common.error.inquiry.button': 'Contact',
    'common.error.pluginId': 'Plugin ID',
    'common.error.pluginName': 'Plugin Name',
    'common.error.version': 'Version',
    'common.error.errorMessage': 'Error Message',
    'common.error.unknownError': 'Unknown Error',
    'common.error.errorStack': 'Error Stack',
    'common.error.errorDetails': 'Error Details',

    'common.config.resetButton.tooltip': 'Reset plugin settings',
    'common.config.resetDialog.title': 'Reset Settings',
    'common.config.resetDialog.message':
      'This will reset the plugin settings to their initial state. Are you sure?',
    'common.config.resetDialog.execute': 'Execute',
    'common.config.resetDialog.cancel': 'Cancel',
    'common.config.resetSuccess': 'Settings reset successfully',

    'common.userType.user': 'User',
    'common.userType.group': 'Group',
    'common.userType.organization': 'Organization',
    'common.userType.userName': 'Username',
    'common.userType.groupName': 'Group Name',
    'common.userType.organizationName': 'Organization Name',

    'common.tooltip.recordDetail': 'Record Details',
    'common.tooltip.recordEdit': 'Edit Record',
    'common.tooltip.recordDelete': 'Delete Record',
    'common.tooltip.lookupCopyField':
      'This field cannot be edited because it is set as a lookup field copy destination',
    'common.tooltip.noEditPermission': 'No edit permission',
    'common.tooltip.add': 'Add',
    'common.tooltip.delete': 'Delete',

    'common.cache.inProgress':
      'Cache is in progress. There may still be records that match the criteria.',
    'common.rows': '{0} rows',
    'common.reload': 'Reload',

    'config.app.root.loading': 'Waiting for screen rendering',
    'config.app.config.loading': 'Retrieving configuration information',
    'config.app.form.tabs.basic': 'Basic',
    'config.app.form.tabs.appearance': 'Display & Appearance',
    'config.app.form.tabs.operations': 'Data Operations',
    'config.app.form.tabs.search': 'Search',
    'config.app.form.tabs.advanced': 'Advanced',
    'config.app.form.view-id.title': 'Settings for the list to display the table',
    'config.app.form.view-id.description.1':
      'Please select the list to implement the search function. Only lists with the display format "Customize" can be selected. System administrator privileges are required to change this setting.',
    'config.app.form.view-id.label': 'List name',
    'config.app.form.view-id.error.title':
      'Failed to retrieve the list. Please check your kintone settings.',
    'config.app.form.view-fields.title': 'Settings for fields displayed in the table',
    'config.app.form.view-fields.description.1':
      'Set the fields to be displayed in the list. Only the fields selected in this setting will be the target of the search values entered in the search form.',
    'config.app.form.view-fields.description.2':
      'If you specify a display width that is less than the character width of the header, the display may be cut off. If you set the display width to 0, the width will be automatically adjusted to fit the content.',
    'config.app.form.view-fields.fieldCode.label': 'Target field',
    'config.app.form.view-fields.width.label': 'Display width',
    'config.app.form.view-fields.tooltip.showDetail': 'Open detailed settings for this field',
    'config.app.form.view-fields.tooltip.addField': 'Add display field',
    'config.app.form.view-fields.tooltip.deleteField': 'Delete this display field',
    'config.app.form.view-fields.detailSetting.title': 'Detailed settings for {0}',
    'config.app.form.view-fields.isEditable.title': 'Display in edit screen',
    'config.app.form.view-fields.isEditable.description':
      'If the switch is turned off, it will not be displayed on the edit screen.',
    'config.app.form.view-fields.isEditable.label': 'Display on edit screen',
    'config.app.form.view-fields.displayName.title': 'Display name',
    'config.app.form.view-fields.displayName.description':
      'If a value is set, this value will be displayed instead of the standard field name.',
    'config.app.form.view-fields.displayName.label': 'Display name',
    'config.app.form.view-fields.nowrap.title': 'Text wrapping settings',
    'config.app.form.view-fields.nowrap.description':
      'This is only effective if the width of the field is set. If the switch is turned off, text that does not fit within the default width will wrap. If the switch is turned on, the text will not wrap, and a scrollbar will be displayed if the text does not fit within the default width.',
    'config.app.form.view-fields.nowrap.label': 'Do not wrap text in cell',
    'config.app.form.view-fields.maxHeight.title': 'Cell height limit',
    'config.app.form.view-fields.maxHeight.description':
      'Set the maximum height of the cell. If a value is set, the cell height remains fixed even for multi-line field values, and a vertical scrollbar is displayed. If left blank, the cell height expands automatically.',
    'config.app.form.view-fields.maxHeight.label': 'Maximum height (pixels)',
    'config.app.form.view-type.title': 'Display type settings',
    'config.app.form.view-type.description.1':
      'Set how to display the records. If you select the card type, the first attachment field among the displayed fields will be referenced for the image.',
    'config.app.form.view-type.label': 'Display type',
    'config.app.form.view-type.table': 'Table format',
    'config.app.form.view-type.card': 'Card format',
    'config.app.form.isViewTypeControlEnabled.description':
      'If this setting is enabled, a form will be displayed that allows you to change the display type of the list.',
    'config.app.form.isViewTypeControlEnabled.label': 'Allow changing display type from list',
    'config.app.form.table-density.title': 'Table spacing settings',
    'config.app.form.table-density.description.1':
      'Set the table spacing layout. Standard keeps the current spacing, while Compact reduces spacing and shows row dividers.',
    'config.app.form.table-density.label': 'Table spacing',
    'config.app.form.table-density.default': 'Standard',
    'config.app.form.table-density.compact': 'Compact',
    'config.app.form.isTableDensityControlShown.description':
      'If this setting is enabled, a button for switching table spacing will be displayed on the list.',
    'config.app.form.isTableDensityControlShown.label': 'Allow changing table spacing from list',
    'config.app.form.paginationChunk.label': 'Number of items displayed per page',
    'config.app.form.isPaginationChunkControlShown.description':
      'If this setting is enabled, a form will be displayed that allows you to change the number of records displayed per page.',
    'config.app.form.isPaginationChunkControlShown.label':
      'Allow changing number of items displayed from list',
    'config.app.form.pagination.title': 'Pagination settings',
    'config.app.form.pagination.description.1':
      'You can change the number of records displayed per page. In low-spec environments, reducing the number of displayed records may improve performance.',
    'config.app.form.sortCriteria.title': 'List sort criteria settings',
    'config.app.form.isViewSortConditionEnabled.description':
      'Set whether to apply the sort conditions set for the target list to the plugin list. If this setting is disabled, the plugin list will always display the newest records first.',
    'config.app.form.isViewSortConditionEnabled.label': 'Enable list sort conditions',
    'config.app.form.isSortable.title': 'Item sorting settings',
    'config.app.form.isSortable.description':
      'If this setting is enabled, you can sort records in ascending or descending order by clicking the list header. Some field types may not be sortable.',
    'config.app.form.isSortable.label': 'Enable item sorting',
    'config.app.form.csvExport.title': 'CSV export settings',
    'config.app.form.csvExport.description':
      'If this setting is enabled, a CSV export button will be displayed in the list. The exported list will be filtered by the values entered in the search form. Note that it is not compatible with the standard kintone CSV export function.',
    'config.app.form.isCsvExportEnabled.label': 'Enable CSV export function',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'CSV download restrictions',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      "In addition to the standard app permissions, you can set unique CSV download permissions for the plugin. If this setting is enabled, only specified users can use the plugin's CSV download function.",
    'config.app.form.isCsvDownloaderControlEnabled.label': 'Restrict users who can download CSV',
    'config.app.form.csvDownloaders.title': 'Users who can download CSV',
    'config.app.form.csvDownloaders.description':
      "Set the users who can download CSV. Only the specified users, groups, and organizations can use the plugin's CSV download function.",
    'config.app.form.editFeatures.title': 'Edit feature settings',
    'config.app.form.isEditable.description':
      'With the exception of some fields, you can edit each field of the record from the list. Only users with edit permissions for the record can edit it.',
    'config.app.form.isEditable.label': 'Enable editing in list',
    'config.app.form.isInlineCellEditingEnabled.description':
      'Double-clicking a cell allows you to inline-edit only that field. This setting only works when "Enable editing in list" is enabled.',
    'config.app.form.isInlineCellEditingEnabled.label':
      'Enable inline editing by double-clicking a cell',
    'config.app.form.isEditorControlEnabled.title': 'Edit feature restrictions',
    'config.app.form.isEditorControlEnabled.description':
      "In addition to the standard app permissions, you can set unique edit permissions for the plugin. If this setting is enabled, only specified users can use the plugin's edit function. It does not affect editing in the standard kintone detail screen.",
    'config.app.form.isEditorControlEnabled.label': 'Restrict users who can edit',
    'config.app.form.editors.title': 'Users who can edit',
    'config.app.form.editors.description':
      "Set the users who can edit. Only the specified users, groups, and organizations can use the plugin's edit function. It does not affect the standard kintone record editing function.",
    'config.form.user.type.user': 'User',
    'config.form.user.type.group': 'Group',
    'config.form.user.type.organization': 'Organization',
    'config.form.user.label.user': 'User Name',
    'config.form.user.label.group': 'Group Name',
    'config.form.user.label.organization': 'Organization Name',
    'config.form.permission.scope': 'Permission Scope',
    'config.app.form.deleteFeatures.title': 'Delete feature settings',
    'config.app.form.isDeletable.description':
      'You can delete records from the list. Only users with delete permissions for the record can delete it.',
    'config.app.form.isDeletable.label': 'Enable deletion in list',
    'config.app.form.isDeleterControlEnabled.title': 'Delete feature restrictions',
    'config.app.form.isDeleterControlEnabled.description':
      "In addition to the standard app permissions, you can set unique delete permissions for the plugin. If this setting is enabled, only specified users can use the plugin's delete function. It does not affect the standard kintone delete function.",
    'config.app.form.isDeleterControlEnabled.label': 'Restrict users who can delete',
    'config.app.form.deleters.title': 'Users who can delete',
    'config.app.form.deleters.description':
      "Set the users who can delete. Only the specified users, groups, and organizations can use the plugin's delete function. It does not affect the standard kintone record delete function.",
    'config.app.form.bulkUpdate.title': 'Bulk update feature settings',
    'config.app.form.isBulkUpdateEnabled.description':
      'You can bulk update filtered records. Only users with edit permissions for the records can update them.',
    'config.app.form.isBulkUpdateEnabled.label': 'Enable bulk update feature',
    'config.app.form.isBulkUpdaterControlEnabled.title': 'Bulk update feature restrictions',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      "In addition to the standard app permissions, you can set unique bulk update permissions for the plugin. If this setting is enabled, only specified users can use the plugin's bulk update function.",
    'config.app.form.isBulkUpdaterControlEnabled.label': 'Restrict users who can bulk update',
    'config.app.form.bulkUpdaters.title': 'Users who can bulk update',
    'config.app.form.bulkUpdaters.description':
      "Set the users who can bulk update. Only the specified users, groups, and organizations can use the plugin's bulk update function.",
    'config.app.form.extractedInputs.title': 'Additional search form',
    'config.app.form.extractedInputs.description':
      'In addition to the standard search form that targets all fields, you can add a search form that targets only specific fields. The added search form can be used in conjunction with the search form that targets all fields.',
    'config.app.form.extractedInputs.type.label': 'Search type',
    'config.app.form.extractedInputs.type.text': 'Text',
    'config.app.form.extractedInputs.type.dropdown': 'Dropdown',
    'config.app.form.extractedInputs.type.multiSelect': 'Multi-select',
    'config.app.form.extractedInputs.type.date': 'Date',
    'config.app.form.extractedInputs.type.month': 'Month',
    'config.app.form.extractedInputs.type.year': 'Year',
    'config.app.form.extractedInputs.fieldCode.label': 'Target field',
    'config.app.form.extractedInputs.tooltip.addField': 'Add display field',
    'config.app.form.extractedInputs.tooltip.deleteField': 'Delete this display field',
    'config.app.form.advancedSettings.title': 'Advanced options',
    'config.app.form.fuzzySearch.title': 'Fuzzy search settings',
    'config.app.form.isCaseSensitive.label':
      'Distinguish between uppercase and lowercase letters when filtering',
    'config.app.form.isKatakanaSensitive.label':
      'Distinguish between Katakana and Hiragana when filtering',
    'config.app.form.isHankakuKatakanaSensitive.label':
      'Distinguish between half-width and full-width Katakana when filtering',
    'config.app.form.isZenkakuEisujiSensitive.label':
      'Distinguish between full-width and half-width alphanumeric characters when filtering',
    'config.app.form.isHebonSensitive.label':
      'Distinguish between alphabet (romaji) and kana when filtering',
    'config.app.form.searchSettings.title': 'Search settings',
    'config.app.form.isAllFieldsSearchEnabled.label': 'Search all fields',
    'config.app.form.isAllFieldsSearchEnabled.description':
      'When enabled, fields not configured as display fields will also be included in the search. For apps with many fields, this may reduce performance.',
    'config.app.form.isViewFieldsControlEnabled.label':
      'Enable adding/removing display fields on screen',
    'config.app.form.isViewFieldsControlEnabled.description':
      'When enabled, a "Field Settings" button will be displayed on the list screen, allowing users to dynamically change which fields are displayed. Enabling this option will fetch all fields.',
    'config.app.form.frozenFieldCount.title': 'Frozen columns',
    'config.app.form.frozenFieldCount.description':
      'Freeze the specified number of field columns from the left. Frozen columns remain visible during horizontal scrolling.',
    'config.app.form.frozenFieldCount.label': 'Number of frozen columns',
    'config.app.form.frozenFieldCount.none': 'None',
    'config.app.form.formatRules.title': 'Conditional formatting',
    'config.app.form.formatRules.description':
      'Set rules to change the background or font color of rows or cells based on field values. When multiple rules apply to the same target, later rules take priority.',
    'config.app.form.formatRules.fieldCode.label': 'Field to evaluate',
    'config.app.form.formatRules.conditionType.label': 'Condition',
    'config.app.form.formatRules.conditionType.always': 'Always',
    'config.app.form.formatRules.conditionType.empty': 'Is empty',
    'config.app.form.formatRules.conditionType.full': 'Is not empty',
    'config.app.form.formatRules.conditionType.equal': 'Equals',
    'config.app.form.formatRules.conditionType.notEqual': 'Does not equal',
    'config.app.form.formatRules.conditionType.greater': 'Is greater than',
    'config.app.form.formatRules.conditionType.less': 'Is less than',
    'config.app.form.formatRules.conditionType.includes': 'Contains',
    'config.app.form.formatRules.conditionType.notIncludes': 'Does not contain',
    'config.app.form.formatRules.conditionValue.label': 'Value',
    'config.app.form.formatRules.targetType.label': 'Apply to',
    'config.app.form.formatRules.targetType.row': 'Entire row',
    'config.app.form.formatRules.targetType.cell': 'Specific cell',
    'config.app.form.formatRules.targetFieldCode.label': 'Target cell field',
    'config.app.form.formatRules.targetFieldCode.fileIcon': 'File icon (first column)',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon': 'Edit/Delete icon (last column)',
    'config.app.form.formatRules.backgroundColor.label': 'Background',
    'config.app.form.formatRules.fontColor.label': 'Font color',
    'config.app.form.formatRules.conditionType.dateEqual': 'Date equals',
    'config.app.form.formatRules.conditionType.dateNotEqual': 'Date does not equal',
    'config.app.form.formatRules.conditionType.dateBefore': 'Date is before',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': 'Date is on or before',
    'config.app.form.formatRules.conditionType.dateAfter': 'Date is after',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': 'Date is on or after',
    'config.app.form.formatRules.dateValueType.label': 'Date specification',
    'config.app.form.formatRules.dateValueType.fixed': 'Specific date',
    'config.app.form.formatRules.dateValueType.relative': 'Relative days',
    'config.app.form.formatRules.dateValueType.preset': 'Preset',
    'config.app.form.formatRules.dateValue.label': 'Date',
    'config.app.form.formatRules.dateRelativeValue.label': 'Value',
    'config.app.form.formatRules.dateRelativeUnit.label': 'Unit',
    'config.app.form.formatRules.dateRelativeUnit.day': 'Day(s)',
    'config.app.form.formatRules.dateRelativeUnit.month': 'Month(s)',
    'config.app.form.formatRules.dateRelativeUnit.year': 'Year(s)',
    'config.app.form.formatRules.datePreset.label': 'Preset',
    'config.app.form.formatRules.datePreset.today': 'Today',
    'config.app.form.formatRules.datePreset.yesterday': 'Yesterday',
    'config.app.form.formatRules.datePreset.tomorrow': 'Tomorrow',
    'config.app.form.formatRules.datePreset.lastWeek': 'Last week',
    'config.app.form.formatRules.datePreset.thisWeek': 'This week',
    'config.app.form.formatRules.datePreset.nextWeek': 'Next week',
    'config.app.form.formatRules.datePreset.lastMonth': 'Last month',
    'config.app.form.formatRules.datePreset.thisMonth': 'This month',
    'config.app.form.formatRules.datePreset.nextMonth': 'Next month',
    'config.app.form.formatRules.datePreset.lastYear': 'Last year',
    'config.app.form.formatRules.datePreset.thisYear': 'This year',
    'config.app.form.formatRules.datePreset.nextYear': 'Next year',
    'config.app.form.formatRules.conditionType.selectIncludes': 'Contains any of',
    'config.app.form.formatRules.conditionType.selectNotIncludes': 'Contains none of',
    'config.app.form.formatRules.selectValues.label': 'Options',
    'config.app.form.pageTransition.title': 'Page transition settings',
    'config.app.form.isOpenInNewTab.label': 'Open record detail screen in a new tab',
    'config.app.form.recordCache.title': 'Cache settings',
    'config.app.form.recordCache.description':
      'Caches app records, field definitions, and form layout in the browser (IndexedDB) so the list appears instantly on the next visit, then automatically syncs to the latest state in the background. Reduces API calls and improves display speed.',
    'config.app.form.isRecordCacheEnabled.label': 'Cache records to speed up display',
    'desktop.recordCache.staleWarning':
      'The displayed content may be outdated. Reload to check the latest state.',
    'config.app.form.joinConditions.title': 'JOIN - Reference and update records from other apps',
    'config.app.form.joinConditions.description':
      'You can reference and update records from other apps based on specific keys. When you add a join setting, you can add fields from the joined app in the "Settings for fields displayed in the table". In the current version, the first record that matches the key information for each record is referenced.',

    'config.app.form.createViewButton.label': 'Create new list',
    'config.app.toast.createView': 'List created',
    'config.app.toast.createViewFailed': 'Failed to create list',
    'config.app.form.importViewFieldsButton.label': 'Import from standard kintone list',
    'config.app.form.importViewFields.dialog.title':
      'Select the list to import field information from',

    'config.error.appInfoRetrievalFailedError': 'Failed to retrieve app information',
    'config.error.appViewsRetrievalFailedError': 'Failed to retrieve app views information',
    'config.error.root-not-found': `The plugin's HTML does not contain a root element. An element with id="settings" is required to render the plugin settings.`,
    'config.app.sidebar.append-button.label': 'New settings',
    'config.app.sidebar.label.heading': 'Settings',
    'config.app.sidebar.label.default': 'Not set',
    'config.app.sidebar.toast.delete': 'Deleted settings information',
    'config.app.sidebar.toast.copy': 'Copied settings information',
    'config.app.sidebar.toast.paste': 'Pasted settings information',
    'config.app.sidebar.toast.paste.failure': 'The format of the settings information is incorrect',
    'config.app.sidebar.toast.paste.error.validation':
      'The format of the settings information is incorrect',

    'config.toast.save': 'Settings saved',
    'config.toast.reset': 'Settings reset',
    'config.toast.import': 'Settings information imported',
    'config.toast.export': 'Plugin settings information exported',
    'config.error.import':
      'Failed to import settings information, please check the file for errors',
    'config.error.export':
      'Failed to export plugin settings information. Please contact the plugin developer.',
    'config.error.migration.title': 'Configuration Load Error',
    'config.error.migration.description':
      'An error occurred while loading the saved plugin configuration. The settings may be corrupted or the migration from an older version may have failed.',
    'config.error.migration.errorDetails': 'Error Details',
    'config.error.migration.recoverySteps': 'To resolve this issue, follow these steps:',
    'config.error.migration.step1':
      'Click the "Reset Settings" button to restore settings to default',
    'config.error.migration.step2': 'Reconfigure the necessary settings',
    'config.error.migration.step3': 'Click the "Save" button to save the settings',
    'config.error.migration.resetButton': 'Reset Settings',
    'config.error.migration.resetSuccess': 'Settings have been reset. Please reconfigure and save.',
    'config.error.migration.resetFailed':
      'Failed to reset settings. Please reload the page and try again.',

    'desktop.app.empty.title': 'No records matching the conditions were found.',
    'desktop.app.empty.description.1':
      'In addition to the search conditions entered, the list filtering conditions are also applied.',
    'desktop.app.empty.description.2':
      'If you cannot find the record you are looking for, please check the filtering conditions.',
    'config.app.form.hiddenUntilSearched.title': 'Display when opening the view',
    'config.app.form.hiddenUntilSearched.description':
      'When enabled, no records are displayed in the view until a value is entered in the search box or an additional search form. CSV export and bulk update are also unavailable until search criteria are entered. If default values are set for additional search forms, the results filtered by those values are displayed. This option only omits the display and does not restrict access to records. To restrict access, configure the app permissions.',
    'config.app.form.isHiddenUntilSearched.label':
      'Do not display records until search criteria are entered',
    'desktop.app.searchPrompt.title': 'Enter search criteria',
    'desktop.app.searchPrompt.description':
      'Records matching your search criteria will appear here.',
    'desktop.app.searchPrompt.loading': 'Preparing search results…',
    'desktop.app.searchPrompt.reload':
      'The records required for the search could not be loaded. Please reload the page.',
    'desktop.app.editor.title': 'Edit record',
    'desktop.app.editor.save': 'Save',
    'desktop.app.editor.cancel': 'Cancel',
    'desktop.app.discardConfirm.title': 'Discard changes?',
    'desktop.app.discardConfirm.description': 'Any unsaved changes will be lost.',
    'desktop.app.discardConfirm.continue': 'Keep editing',
    'desktop.app.discardConfirm.discard': 'Discard and close',
    'desktop.app.inlineEditor.hint': 'Enter to save / Esc to cancel',
    'desktop.app.inlineEditor.hintSelect': 'Click outside to save / Esc to cancel',
    'desktop.app.inlineEditor.saveFailed':
      'Could not save. Fix the value and save, or press Esc to cancel.',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter to save / Esc to cancel',
    'desktop.app.editor.lookup.success': 'Data has been retrieved from the reference source',
    'desktop.app.toast.recordUpdated': 'Record updated',
    'desktop.app.toast.partialRecordUpdated':
      'Record updated, but {0} records could not be updated ({1})',
    'desktop.app.toast.recordUpdateFailed': 'Failed to update record',
    'desktop.app.toast.recordUpdateFailedWithMessage': 'Failed to update record ({0})',
    'desktop.app.toast.recordDeleted': 'Record deleted',
    'desktop.app.toast.recordDeleteFailed': 'Failed to delete record',
    'desktop.app.toast.csvExport': 'CSV exported',
    'desktop.app.toast.csvExportFailed': 'Failed to export CSV',
    'desktop.app.toast.pluginConditionRetrievalError':
      'Failed to retrieve plugin settings information',
    'desktop.app.toast.recordNotFound':
      'CSV could not be exported because the target record does not exist.',
    'desktop.app.tooltip.csvExport': 'Export CSV file with current search conditions',
    'desktop.app.tableDensity.label': 'Table spacing',
    'desktop.app.tableDensity.default': 'Standard layout',
    'desktop.app.tableDensity.compact': 'Compact layout',
    'desktop.error.domainCursorCreationLimitReachedError':
      'The limit for creating cursors in the domain you are using has been reached. Please try again after some time.',
    'desktop.error.appInfoRetrievalFailedError': 'Failed to retrieve app information',
    'desktop.error.unknownError': 'An error occurred. Please try again after some time.',
    'desktop.error.view.title': 'An error occurred',
    'desktop.error.view.reload': 'Reload',
    'desktop.error.view.detailSummary': 'Show error details',
    'desktop.error.invalidFilterEntity.title':
      'The filter condition of this list refers to a user that no longer exists',
    'desktop.error.invalidFilterEntity.description':
      'Records could not be retrieved because a user, group, or organization specified in the filter condition of this list has been deleted.',
    'desktop.error.invalidFilterEntity.stepsTitle':
      'How to fix (app administrator permission required)',
    'desktop.error.invalidFilterEntity.steps.1':
      'Open the app settings and open this list from the "List" settings',
    'desktop.error.invalidFilterEntity.steps.2':
      'Check the users, groups, and organizations specified in the filter condition',
    'desktop.error.invalidFilterEntity.steps.3':
      'Remove the deleted user, group, or organization from the condition, or change the condition',
    'desktop.error.invalidFilterEntity.steps.4': 'Save the settings and update the app',
    'desktop.error.invalidFilterEntity.note':
      'Standard kintone lists do not raise an error in this case, so the invalid condition can easily go unnoticed.',

    'desktop.bulkUpdate.title': 'Bulk Update Records',
    'desktop.bulkUpdate.targetRecordsCount': 'Target Records: {0}',
    'desktop.bulkUpdate.field': 'Field to Update',
    'desktop.bulkUpdate.value': 'Value',
    'desktop.bulkUpdate.valueHint': 'All target records will be updated to this value',
    'desktop.bulkUpdate.clearValue': 'Clear value',
    'desktop.bulkUpdate.cancel': 'Cancel',
    'desktop.bulkUpdate.button': 'Bulk Update',
    'desktop.bulkUpdate.success': 'Updated {0} record(s)',
    'desktop.bulkUpdate.partialFailureWarning':
      'Some records may have already been updated. Please reload the list to check the latest status.',
    'desktop.bulkUpdate.notReady':
      'Bulk update is unavailable until all records have loaded. Please wait until the number of target records is final.',
    'desktop.bulkUpdate.reloadRequired':
      'Bulk update is unavailable because the latest records could not be loaded. Please reload the list.',
    'desktop.bulkUpdate.confirmMessage':
      'The "{1}" field of {0} record(s) will be updated to the following value. This cannot be undone.',
    'desktop.bulkUpdate.confirmClearMessage':
      'The "{1}" field of {0} record(s) will be cleared. This cannot be undone.',
    'desktop.bulkUpdate.confirmButton': 'Update {0} record(s)',
    'desktop.bulkUpdate.back': 'Back',
    'desktop.bulkUpdate.next': 'Review',

    'common.auth.serverError': 'A server error occurred. Please contact the administrator.',
    'common.auth.licenseExpired': 'The license has expired.',
    'common.auth.licenseInvalid': 'The license is invalid',
    'common.config.plusOnly': 'This feature is available only in the Smart View Plus plugin',
    'common.config.freeEdition.singleInputOnly':
      'Only one filter form can be configured in the free edition',
    'common.config.freeEdition.singleRuleOnly':
      'Only one format rule can be configured in the free edition',
    'common.config.freeEdition.singleMinigraphOnly':
      'Mini graphs can be enabled for only one field in the free edition',
    'config.app.form.view-fields.minigraph.title': 'Minigraph',
    'config.app.form.view-fields.minigraph.description':
      'Display the subtable as a simple graph instead of a table.',
    'config.app.form.view-fields.minigraph.label': 'Display minigraph',
    'config.app.form.view-fields.minigraph.graphType.label': 'Graph Type',
    'config.app.form.view-fields.minigraph.valueField.label': 'Field to use as value',
    'config.app.form.view-fields.minigraph.labelField.label': 'Field to use as label',
    'config.app.form.view-fields.minigraph.graphType.bar': 'Bar chart',
    'config.app.form.view-fields.minigraph.graphType.stackedBar': 'Stacked bar chart (horizontal)',
    'config.app.form.view-fields.minigraph.graphType.pie': 'Pie chart',
    'config.app.form.isViewFieldsControlEnabled.title': 'Control over display fields on screen',
  },
  es: {
    'common.close': 'Cerrar',
    'common.autocomplete.options.appName': 'Aplicación: {0}',
    'common.autocomplete.options.fieldCode': 'Código: {0}',

    'common.loading.retry': 'Reintentando',
    'common.error.occurred': 'Ocurrió un error',
    'common.error.hints': 'Sugerencias para resolver errores',
    'common.error.retry.title': 'Reintentar el proceso',
    'common.error.retry.description':
      'Haga clic en el botón "Reintentar" a continuación para volver a ejecutar el proceso.',
    'common.error.retry.button': 'Reintentar',
    'common.error.latestVersion.title': 'Instalar la versión más reciente del plugin',
    'common.error.latestVersion.description1':
      'Instalar la versión más reciente del plugin puede resolver el problema.',
    'common.error.latestVersion.description2':
      'Descargue la versión más reciente desde el enlace a continuación y vuelva a instalarla.',
    'common.error.latestVersion.button': 'Descargar Versión Más Reciente',
    'common.error.updateSettings.title': 'Actualizar configuración del plugin',
    'common.error.updateSettings.description':
      'La configuración guardada del plugin puede estar desactualizada. Actualice la configuración del plugin siguiendo estos pasos.',
    'common.error.updateSettings.steps.1': 'Abrir la pantalla de configuración del plugin',
    'common.error.updateSettings.steps.2':
      'Hacer clic en el botón "Guardar" sin cambiar la configuración',
    'common.error.updateSettings.steps.3': 'Actualizar la aplicación',
    'common.error.updateSettings.steps.4': 'Verificar si la operación ha mejorado',
    'common.error.updateSettings.steps.5':
      '-- Si la operación no ha mejorado, siga estos pasos adicionales --',
    'common.error.updateSettings.steps.6':
      'Abrir nuevamente la pantalla de configuración del plugin y hacer clic en el botón de reset en la parte inferior derecha',
    'common.error.updateSettings.steps.7':
      'Realizar la configuración necesaria y hacer clic en el botón "Guardar"',
    'common.error.updateSettings.steps.8': 'Actualizar la aplicación',
    'common.error.updateSettings.steps.9': 'Verificar si la operación ha mejorado',
    'common.error.inquiry.title': 'Contacto',
    'common.error.inquiry.description':
      'Si el problema persiste después de intentar todo lo anterior, póngase en contacto con el desarrollador con los detalles del error a continuación.',
    'common.error.inquiry.button': 'Contactar',
    'common.error.pluginId': 'ID del Plugin',
    'common.error.pluginName': 'Nombre del Plugin',
    'common.error.version': 'Versión',
    'common.error.errorMessage': 'Mensaje de Error',
    'common.error.unknownError': 'Error Desconocido',
    'common.error.errorStack': 'Pila de Error',
    'common.error.errorDetails': 'Detalles del Error',

    'common.config.resetButton.tooltip': 'Restablecer configuración del plugin',
    'common.config.resetDialog.title': 'Restablecer Configuración',
    'common.config.resetDialog.message':
      'Esto restablecerá la configuración del plugin a su estado inicial. ¿Está seguro?',
    'common.config.resetDialog.execute': 'Ejecutar',
    'common.config.resetDialog.cancel': 'Cancelar',
    'common.config.resetSuccess': 'Configuración restablecida exitosamente',

    'common.userType.user': 'Usuario',
    'common.userType.group': 'Grupo',
    'common.userType.organization': 'Organización',
    'common.userType.userName': 'Nombre de Usuario',
    'common.userType.groupName': 'Nombre de Grupo',
    'common.userType.organizationName': 'Nombre de Organización',

    'common.tooltip.recordDetail': 'Detalles del Registro',
    'common.tooltip.recordEdit': 'Editar Registro',
    'common.tooltip.recordDelete': 'Eliminar Registro',
    'common.tooltip.lookupCopyField':
      'Este campo no se puede editar porque está configurado como destino de copia de campo de lookup',
    'common.tooltip.noEditPermission': 'Sin permisos de edición',
    'common.tooltip.add': 'Agregar',
    'common.tooltip.delete': 'Eliminar',

    'common.cache.inProgress':
      'El caché está en progreso. Puede que aún existan registros que coincidan con los criterios.',
    'common.rows': '{0} filas',
    'common.reload': 'Recargar',

    'config.app.root.loading': 'Esperando la renderización de la pantalla',
    'config.app.config.loading': 'Obteniendo información de configuración',
    'config.app.form.tabs.basic': 'Básico',
    'config.app.form.tabs.appearance': 'Visualización y apariencia',
    'config.app.form.tabs.operations': 'Operaciones de datos',
    'config.app.form.tabs.search': 'Búsqueda',
    'config.app.form.tabs.advanced': 'Avanzado',
    'config.app.form.view-id.title': 'Configuración de la vista de la tabla',
    'config.app.form.view-id.description.1':
      'Seleccione la vista para implementar la función de búsqueda. Solo se pueden seleccionar vistas con el formato de visualización "Personalizado". Se requieren permisos de administrador del sistema para cambiar esta configuración.',
    'config.app.form.view-id.label': 'Nombre de la vista',
    'config.app.form.view-id.error.title':
      'Error al obtener la lista. Por favor, verifique la configuración de kintone.',
    'config.app.form.view-fields.title': 'Configuración de los campos a mostrar en la tabla',
    'config.app.form.view-fields.description.1':
      'Configure los campos a mostrar en la vista. Solo los campos seleccionados en esta configuración serán objeto de búsqueda con los valores ingresados en el formulario de búsqueda.',
    'config.app.form.view-fields.description.2':
      'Si especifica un ancho de visualización menor que el ancho del encabezado, es posible que la visualización se corte. Si establece el ancho en 0, el ancho se ajustará automáticamente al contenido.',
    'config.app.form.view-fields.fieldCode.label': 'Campo objetivo',
    'config.app.form.view-fields.width.label': 'Ancho de visualización',
    'config.app.form.view-fields.tooltip.showDetail': 'Abrir configuración detallada de este campo',
    'config.app.form.view-fields.tooltip.addField': 'Agregar campo de visualización',
    'config.app.form.view-fields.tooltip.deleteField': 'Eliminar este campo de visualización',
    'config.app.form.view-fields.detailSetting.title': 'Configuración detallada de {0}',
    'config.app.form.view-fields.isEditable.title': 'Visualización en la pantalla de edición',
    'config.app.form.view-fields.isEditable.description':
      'Si desactiva el interruptor, no se mostrará en la pantalla de edición.',
    'config.app.form.view-fields.isEditable.label': 'Mostrar en la pantalla de edición',
    'config.app.form.view-fields.displayName.title': 'Nombre de visualización',
    'config.app.form.view-fields.displayName.description':
      'Si se establece un valor, se mostrará este valor en lugar del nombre de campo estándar.',
    'config.app.form.view-fields.displayName.label': 'Nombre de visualización',
    'config.app.form.view-fields.nowrap.title': 'Configuración de ajuste de texto',
    'config.app.form.view-fields.nowrap.description':
      'Solo es efectivo si se ha configurado el ancho del campo. Si desactiva el interruptor, el texto que no cabe en el ancho predeterminado se ajustará. Si activa el interruptor, el texto no se ajustará y se mostrará una barra de desplazamiento si no cabe en el ancho predeterminado.',
    'config.app.form.view-fields.nowrap.label': 'No ajustar el texto dentro de la celda',
    'config.app.form.view-fields.maxHeight.title': 'Límite de altura de celda',
    'config.app.form.view-fields.maxHeight.description':
      'Establezca la altura máxima de la celda. Si se establece un valor, la altura de la celda permanece fija incluso para valores de campo multilínea y se muestra una barra de desplazamiento vertical. Si se deja en blanco, la altura de la celda se expande automáticamente.',
    'config.app.form.view-fields.maxHeight.label': 'Altura máxima (píxeles)',
    'config.app.form.view-type.title': 'Configuración del tipo de visualización',
    'config.app.form.view-type.description.1':
      'Configure cómo se mostrarán los registros. Si selecciona el tipo de tarjeta, el primer campo de archivo adjunto de los campos a mostrar se referenciará como imagen.',
    'config.app.form.view-type.label': 'Tipo de visualización',
    'config.app.form.view-type.table': 'Formato de tabla',
    'config.app.form.view-type.card': 'Formato de tarjeta',
    'config.app.form.isViewTypeControlEnabled.description':
      'Si habilita esta configuración, se mostrará un formulario que permite cambiar el tipo de visualización de la vista.',
    'config.app.form.isViewTypeControlEnabled.label':
      'Permitir cambiar el tipo de visualización desde la vista',
    'config.app.form.table-density.title': 'Configuración del espaciado de tabla',
    'config.app.form.table-density.description.1':
      'Configure el espaciado de la tabla. Estándar mantiene el espaciado actual, mientras Compacto reduce el espaciado y muestra separadores de fila.',
    'config.app.form.table-density.label': 'Espaciado de tabla',
    'config.app.form.table-density.default': 'Estándar',
    'config.app.form.table-density.compact': 'Compacto',
    'config.app.form.isTableDensityControlShown.description':
      'Si habilita esta configuración, se mostrará un botón para cambiar el espaciado de la tabla en la vista.',
    'config.app.form.isTableDensityControlShown.label':
      'Permitir cambiar el espaciado de tabla desde la vista',
    'config.app.form.paginationChunk.label': 'Número de registros por página',
    'config.app.form.isPaginationChunkControlShown.description':
      'Si habilita esta configuración, se mostrará un formulario que permite cambiar el número de registros por página.',
    'config.app.form.isPaginationChunkControlShown.label':
      'Permitir cambiar el número de registros por página desde la vista',
    'config.app.form.pagination.title': 'Configuración de paginación',
    'config.app.form.pagination.description.1':
      'Puede cambiar el número de registros mostrados por página. En entornos de baja especificación, reducir el número de registros mostrados puede mejorar el rendimiento.',
    'config.app.form.sortCriteria.title': 'Configuración de criterios de ordenación de la vista',
    'config.app.form.isViewSortConditionEnabled.description':
      'Configure si se aplicarán los criterios de ordenación establecidos en la vista objetivo también en la vista del plugin. Si desactiva esta configuración, la vista del plugin siempre mostrará los registros más recientes primero.',
    'config.app.form.isViewSortConditionEnabled.label':
      'Habilitar criterios de ordenación de la vista',
    'config.app.form.isSortable.title': 'Configuración de ordenación de elementos',
    'config.app.form.isSortable.description':
      'Si habilita esta configuración, podrá ordenar los registros en orden ascendente o descendente haciendo clic en el encabezado de la vista. Dependiendo del tipo de campo, es posible que no se pueda ordenar.',
    'config.app.form.isSortable.label': 'Habilitar ordenación de elementos',
    'config.app.form.csvExport.title': 'Configuración de exportación CSV',
    'config.app.form.csvExport.description':
      'Si habilita esta configuración, se mostrará un botón de exportación CSV en la vista. La vista exportada se filtrará según los valores ingresados en el formulario de búsqueda. Tenga en cuenta que no es compatible con la función de exportación CSV estándar de kintone.',
    'config.app.form.isCsvExportEnabled.label': 'Habilitar la función de exportación CSV',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'Restricciones de descarga de CSV',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      'Además de la configuración de permisos estándar de la aplicación, puede configurar permisos de descarga CSV específicos del plugin. Si habilita esta configuración, los usuarios no especificados no podrán utilizar la función de descarga CSV del plugin.',
    'config.app.form.isCsvDownloaderControlEnabled.label':
      'Restringir usuarios que pueden descargar CSV',
    'config.app.form.csvDownloaders.title': 'Usuarios que pueden descargar CSV',
    'config.app.form.csvDownloaders.description':
      'Establezca los usuarios que pueden descargar CSV. Solo los usuarios, grupos y organizaciones especificados pueden usar la función de descarga CSV.',
    'config.app.form.editFeatures.title': 'Configuración de funciones de edición',
    'config.app.form.isEditable.description':
      'Excepto algunos campos, podrá editar cada campo del registro desde la vista. Solo los usuarios con permisos de edición sobre el registro podrán editar.',
    'config.app.form.isEditable.label': 'Habilitar edición en la vista',
    'config.app.form.isInlineCellEditingEnabled.description':
      'Al hacer doble clic en una celda, podrá editar solo ese campo de forma inline. Esta configuración solo funciona cuando "Habilitar edición en la vista" está activado.',
    'config.app.form.isInlineCellEditingEnabled.label':
      'Habilitar edición inline al hacer doble clic en una celda',
    'config.app.form.isEditorControlEnabled.title': 'Restricción de funciones de edición',
    'config.app.form.isEditorControlEnabled.description':
      'Además de la configuración de permisos estándar de la aplicación, puede configurar permisos de edición específicos del plugin. Si habilita esta configuración, los usuarios no especificados no podrán utilizar las funciones de edición del plugin. No afecta a la edición en la pantalla de detalles estándar de kintone.',
    'config.app.form.isEditorControlEnabled.label': 'Restringir usuarios que pueden editar',
    'config.app.form.editors.title': 'Usuarios que pueden editar',
    'config.app.form.editors.description':
      'Configure los usuarios que pueden editar. Solo los usuarios, grupos y organizaciones especificados podrán utilizar las funciones de edición del plugin. No afecta a la función de edición de registros estándar de kintone.',
    'config.form.user.type.user': 'Usuario',
    'config.form.user.type.group': 'Grupo',
    'config.form.user.type.organization': 'Organización',
    'config.form.user.label.user': 'Nombre de Usuario',
    'config.form.user.label.group': 'Nombre de Grupo',
    'config.form.user.label.organization': 'Nombre de Organización',
    'config.form.permission.scope': 'Ámbito de Permisos',
    'config.app.form.deleteFeatures.title': 'Configuración de funciones de eliminación',
    'config.app.form.isDeletable.description':
      'Podrá eliminar registros desde la vista. Solo los usuarios con permisos de eliminación sobre el registro podrán eliminar.',
    'config.app.form.isDeletable.label': 'Habilitar eliminación en la vista',
    'config.app.form.isDeleterControlEnabled.title': 'Restricción de funciones de eliminación',
    'config.app.form.isDeleterControlEnabled.description':
      'Además de la configuración de permisos estándar de la aplicación, puede configurar permisos de eliminación específicos del plugin. Si habilita esta configuración, los usuarios no especificados no podrán utilizar las funciones de eliminación del plugin. No afecta a la función de eliminación estándar de kintone.',
    'config.app.form.isDeleterControlEnabled.label': 'Restringir usuarios que pueden eliminar',
    'config.app.form.deleters.title': 'Usuarios que pueden eliminar',
    'config.app.form.deleters.description':
      'Configure los usuarios que pueden eliminar. Solo los usuarios, grupos y organizaciones especificados podrán utilizar las funciones de eliminación del plugin. No afecta a la función de eliminación de registros estándar de kintone.',
    'config.app.form.extractedInputs.title': 'Formulario de búsqueda adicional',
    'config.app.form.extractedInputs.description':
      'Además del formulario de búsqueda estándar del plugin que abarca todos los campos, puede agregar formularios de búsqueda que solo abarquen campos específicos. Los formularios de búsqueda agregados se pueden usar junto con el formulario de búsqueda que abarca todos los campos.',
    'config.app.form.extractedInputs.type.label': 'Tipo de búsqueda',
    'config.app.form.extractedInputs.type.text': 'Texto',
    'config.app.form.extractedInputs.type.dropdown': 'Desplegable',
    'config.app.form.extractedInputs.type.multiSelect': 'Selección múltiple',
    'config.app.form.extractedInputs.type.date': 'Fecha',
    'config.app.form.extractedInputs.type.month': 'Mes',
    'config.app.form.extractedInputs.type.year': 'Año',
    'config.app.form.extractedInputs.fieldCode.label': 'Campo objetivo',
    'config.app.form.extractedInputs.tooltip.addField': 'Agregar campo de visualización',
    'config.app.form.extractedInputs.tooltip.deleteField': 'Eliminar este campo de visualización',
    'config.app.form.advancedSettings.title': 'Opciones avanzadas',
    'config.app.form.fuzzySearch.title': 'Configuración de búsqueda difusa',
    'config.app.form.isCaseSensitive.label': 'Distinguir entre mayúsculas y minúsculas al filtrar',
    'config.app.form.isKatakanaSensitive.label': 'Distinguir entre katakana y hiragana al filtrar',
    'config.app.form.isHankakuKatakanaSensitive.label':
      'Distinguir entre katakana de ancho medio y katakana de ancho completo al filtrar',
    'config.app.form.isZenkakuEisujiSensitive.label':
      'Distinguir entre caracteres alfanuméricos de ancho completo y de ancho medio al filtrar',
    'config.app.form.isHebonSensitive.label':
      'Distinguir entre alfabeto (romaji) y kana al filtrar',
    'config.app.form.searchSettings.title': 'Configuración de búsqueda',
    'config.app.form.isAllFieldsSearchEnabled.label': 'Buscar en todos los campos',
    'config.app.form.isAllFieldsSearchEnabled.description':
      'Cuando está habilitado, los campos no configurados como campos de visualización también se incluirán en la búsqueda. Para aplicaciones con muchos campos, esto puede reducir el rendimiento.',
    'config.app.form.isViewFieldsControlEnabled.label':
      'Permitir agregar/eliminar campos de visualización en la pantalla',
    'config.app.form.isViewFieldsControlEnabled.description':
      'Cuando está habilitado, se mostrará un botón "Configuración de campos" en la pantalla de lista, permitiendo a los usuarios cambiar dinámicamente qué campos se muestran. Habilitar esta opción obtendrá todos los campos.',
    'config.app.form.frozenFieldCount.title': 'Columnas fijas',
    'config.app.form.frozenFieldCount.description':
      'Fija el número especificado de columnas de campo desde la izquierda. Las columnas fijas permanecen visibles durante el desplazamiento horizontal.',
    'config.app.form.frozenFieldCount.label': 'Número de columnas fijas',
    'config.app.form.frozenFieldCount.none': 'Ninguna',
    'config.app.form.formatRules.title': 'Formato condicional',
    'config.app.form.formatRules.description':
      'Establezca reglas para cambiar el color de fondo o el color de fuente de filas o celdas según los valores de los campos. Cuando varias reglas se aplican al mismo objetivo, las reglas posteriores tienen prioridad.',
    'config.app.form.formatRules.fieldCode.label': 'Campo a evaluar',
    'config.app.form.formatRules.conditionType.label': 'Condición',
    'config.app.form.formatRules.conditionType.always': 'Siempre',
    'config.app.form.formatRules.conditionType.empty': 'Está vacío',
    'config.app.form.formatRules.conditionType.full': 'No está vacío',
    'config.app.form.formatRules.conditionType.equal': 'Es igual a',
    'config.app.form.formatRules.conditionType.notEqual': 'No es igual a',
    'config.app.form.formatRules.conditionType.greater': 'Es mayor que',
    'config.app.form.formatRules.conditionType.less': 'Es menor que',
    'config.app.form.formatRules.conditionType.includes': 'Contiene',
    'config.app.form.formatRules.conditionType.notIncludes': 'No contiene',
    'config.app.form.formatRules.conditionValue.label': 'Valor',
    'config.app.form.formatRules.targetType.label': 'Aplicar a',
    'config.app.form.formatRules.targetType.row': 'Fila completa',
    'config.app.form.formatRules.targetType.cell': 'Celda específica',
    'config.app.form.formatRules.targetFieldCode.label': 'Campo de celda objetivo',
    'config.app.form.formatRules.targetFieldCode.fileIcon': 'Icono de archivo (primera columna)',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon':
      'Icono de editar/eliminar (última columna)',
    'config.app.form.formatRules.backgroundColor.label': 'Fondo',
    'config.app.form.formatRules.fontColor.label': 'Color de fuente',
    'config.app.form.formatRules.conditionType.dateEqual': 'La fecha es igual a',
    'config.app.form.formatRules.conditionType.dateNotEqual': 'La fecha no es igual a',
    'config.app.form.formatRules.conditionType.dateBefore': 'La fecha es anterior a',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': 'La fecha es anterior o igual a',
    'config.app.form.formatRules.conditionType.dateAfter': 'La fecha es posterior a',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': 'La fecha es posterior o igual a',
    'config.app.form.formatRules.dateValueType.label': 'Tipo de fecha',
    'config.app.form.formatRules.dateValueType.fixed': 'Fecha específica',
    'config.app.form.formatRules.dateValueType.relative': 'Días relativos',
    'config.app.form.formatRules.dateValueType.preset': 'Preestablecido',
    'config.app.form.formatRules.dateValue.label': 'Fecha',
    'config.app.form.formatRules.dateRelativeValue.label': 'Valor',
    'config.app.form.formatRules.dateRelativeUnit.label': 'Unidad',
    'config.app.form.formatRules.dateRelativeUnit.day': 'Día(s)',
    'config.app.form.formatRules.dateRelativeUnit.month': 'Mes(es)',
    'config.app.form.formatRules.dateRelativeUnit.year': 'Año(s)',
    'config.app.form.formatRules.datePreset.label': 'Preestablecido',
    'config.app.form.formatRules.datePreset.today': 'Hoy',
    'config.app.form.formatRules.datePreset.yesterday': 'Ayer',
    'config.app.form.formatRules.datePreset.tomorrow': 'Mañana',
    'config.app.form.formatRules.datePreset.lastWeek': 'Semana pasada',
    'config.app.form.formatRules.datePreset.thisWeek': 'Esta semana',
    'config.app.form.formatRules.datePreset.nextWeek': 'Próxima semana',
    'config.app.form.formatRules.datePreset.lastMonth': 'Mes pasado',
    'config.app.form.formatRules.datePreset.thisMonth': 'Este mes',
    'config.app.form.formatRules.datePreset.nextMonth': 'Próximo mes',
    'config.app.form.formatRules.datePreset.lastYear': 'Año pasado',
    'config.app.form.formatRules.datePreset.thisYear': 'Este año',
    'config.app.form.formatRules.datePreset.nextYear': 'Próximo año',
    'config.app.form.formatRules.conditionType.selectIncludes': 'Contiene alguno de',
    'config.app.form.formatRules.conditionType.selectNotIncludes': 'No contiene ninguno de',
    'config.app.form.formatRules.selectValues.label': 'Opciones',
    'config.app.form.pageTransition.title': 'Configuración de transición de página',
    'config.app.form.isOpenInNewTab.label':
      'Abrir la pantalla de detalles del registro en una nueva pestaña',
    'config.app.form.recordCache.title': 'Configuración de caché',
    'config.app.form.recordCache.description':
      'Almacena en caché los registros, las definiciones de campos y el diseño de formulario de la aplicación en el navegador (IndexedDB) para mostrar la lista al instante en la próxima visita, sincronizando automáticamente con el estado más reciente en segundo plano. Reduce las llamadas a la API y mejora la velocidad de visualización.',
    'config.app.form.isRecordCacheEnabled.label':
      'Almacenar registros en caché para acelerar la visualización',
    'desktop.recordCache.staleWarning':
      'El contenido mostrado puede estar desactualizado. Vuelva a cargar para comprobar el estado más reciente.',
    'config.app.form.joinConditions.title':
      'JOIN - Referenciar y actualizar registros de otras aplicaciones',
    'config.app.form.joinConditions.description':
      'Puede referenciar y actualizar registros de otras aplicaciones basándose en una clave específica. Al agregar una configuración de unión, podrá agregar campos de la aplicación unida en la "Configuración de los campos a mostrar en la tabla". En la versión actual, se referenciará el primer registro que coincida con la información de la clave para cada registro.',

    'config.app.form.createViewButton.label': 'Crear nueva vista',
    'config.app.toast.createView': 'Vista creada',
    'config.app.toast.createViewFailed': 'Error al crear la vista',
    'config.app.form.importViewFieldsButton.label': 'Importar desde la vista estándar de kintone',
    'config.app.form.importViewFields.dialog.title':
      'Seleccione la vista para importar la información del campo',

    'config.error.appInfoRetrievalFailedError': 'Error al obtener la información de la aplicación',
    'config.error.appViewsRetrievalFailedError':
      'Error al obtener la información de las vistas de la aplicación',
    'config.error.root-not-found': `No se encontró el elemento raíz en el HTML del plugin. Se requiere un elemento con id="settings" para renderizar la configuración del plugin.`,
    'config.app.sidebar.append-button.label': 'Nueva configuración',
    'config.app.sidebar.label.heading': 'Configuración',
    'config.app.sidebar.label.default': 'No configurado',
    'config.app.sidebar.toast.delete': 'Información de configuración eliminada',
    'config.app.sidebar.toast.copy': 'Información de configuración copiada',
    'config.app.sidebar.toast.paste': 'Información de configuración pegada',
    'config.app.sidebar.toast.paste.failure':
      'El formato de la información de configuración no es correcto',
    'config.app.sidebar.toast.paste.error.validation':
      'El formato de la información de configuración no es correcto',

    'config.toast.save': 'Configuración guardada',
    'config.toast.reset': 'Configuración restablecida',
    'config.toast.import': 'Información de configuración importada',
    'config.toast.export': 'Información de configuración del plugin exportada',
    'config.error.import':
      'Error al importar la información de configuración, verifique que el archivo no tenga errores',
    'config.error.export':
      'Error al exportar la información de configuración del plugin. Contacte al desarrollador del plugin.',

    'desktop.app.empty.title': 'No se encontraron registros que coincidan con los criterios.',
    'desktop.app.empty.description.1':
      'Además de las condiciones de búsqueda ingresadas, también se aplican las condiciones de filtrado de la vista.',
    'desktop.app.empty.description.2':
      'Si no encuentra el registro que busca, verifique las condiciones de filtrado.',
    'config.app.form.hiddenUntilSearched.title': 'Visualización al abrir la vista',
    'config.app.form.hiddenUntilSearched.description':
      'Cuando está habilitado, no se muestran registros en la vista hasta que se introduzca un valor en el cuadro de búsqueda o en un formulario de búsqueda adicional. La exportación CSV y la actualización masiva tampoco están disponibles hasta que se introduzcan criterios de búsqueda. Si se han configurado valores predeterminados en los formularios de búsqueda adicionales, se muestran los resultados filtrados por esos valores. Esta opción solo omite la visualización y no restringe el acceso a los registros. Para restringir el acceso, configure los permisos de la aplicación.',
    'config.app.form.isHiddenUntilSearched.label':
      'No mostrar registros hasta que se introduzcan criterios de búsqueda',
    'desktop.app.searchPrompt.title': 'Introduzca los criterios de búsqueda',
    'desktop.app.searchPrompt.description':
      'Los registros que coincidan con los criterios de búsqueda aparecerán aquí.',
    'desktop.app.searchPrompt.loading': 'Preparando los resultados de búsqueda…',
    'desktop.app.searchPrompt.reload':
      'No se pudieron cargar los registros necesarios para la búsqueda. Vuelva a cargar la página.',
    'desktop.app.editor.title': 'Editar registro',
    'desktop.app.editor.save': 'Guardar',
    'desktop.app.editor.cancel': 'Cancelar',
    'desktop.app.discardConfirm.title': '¿Descartar los cambios?',
    'desktop.app.discardConfirm.description': 'Se perderán los cambios no guardados.',
    'desktop.app.discardConfirm.continue': 'Seguir editando',
    'desktop.app.discardConfirm.discard': 'Descartar y cerrar',
    'desktop.app.inlineEditor.hint': 'Enter para guardar / Esc para cancelar',
    'desktop.app.inlineEditor.hintSelect': 'Haga clic fuera para guardar / Esc para cancelar',
    'desktop.app.inlineEditor.saveFailed':
      'No se pudo guardar. Corrija el valor y guarde, o pulse Esc para cancelar.',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter para guardar / Esc para cancelar',
    'desktop.app.editor.lookup.success': 'Se obtuvieron los datos de la fuente de referencia',
    'desktop.app.toast.recordUpdated': 'Registro actualizado',
    'desktop.app.toast.partialRecordUpdated':
      'Registro actualizado, pero {0} registros no pudieron ser actualizados ({1})',
    'desktop.app.toast.recordUpdateFailed': 'Error al actualizar el registro',
    'desktop.app.toast.recordUpdateFailedWithMessage': 'Error al actualizar el registro ({0})',
    'desktop.app.toast.recordDeleted': 'Registro eliminado',
    'desktop.app.toast.recordDeleteFailed': 'Error al eliminar el registro',
    'desktop.app.toast.csvExport': 'CSV exportado',
    'desktop.app.toast.csvExportFailed': 'Error al exportar el CSV',
    'desktop.app.toast.pluginConditionRetrievalError':
      'Error al obtener la información de configuración del plugin',
    'desktop.app.toast.recordNotFound':
      'No se pudo exportar el CSV porque no se encontró el registro objetivo.',
    'desktop.app.tooltip.csvExport':
      'Exportar archivo CSV con las condiciones de búsqueda actuales',
    'desktop.app.tableDensity.label': 'Espaciado de tabla',
    'desktop.app.tableDensity.default': 'Diseño estándar',
    'desktop.app.tableDensity.compact': 'Diseño compacto',
    'desktop.error.domainCursorCreationLimitReachedError':
      'Se ha alcanzado el límite de creación de cursores en el dominio que está utilizando. Inténtelo de nuevo más tarde.',
    'desktop.error.appInfoRetrievalFailedError': 'Error al obtener la información de la aplicación',
    'desktop.error.unknownError': 'Ocurrió un error. Inténtelo de nuevo más tarde.',
    'desktop.error.view.title': 'Ocurrió un error',
    'desktop.error.view.reload': 'Recargar',
    'desktop.error.view.detailSummary': 'Mostrar detalles del error',
    'desktop.error.invalidFilterEntity.title':
      'La condición de filtro de la lista hace referencia a un usuario que ya no existe',
    'desktop.error.invalidFilterEntity.description':
      'No se pudieron obtener los registros porque un usuario, grupo u organización especificado en la condición de filtro de esta lista ha sido eliminado.',
    'desktop.error.invalidFilterEntity.stepsTitle':
      'Cómo solucionarlo (se requieren permisos de administrador de la aplicación)',
    'desktop.error.invalidFilterEntity.steps.1':
      'Abra la configuración de la aplicación y abra esta lista desde la configuración de «Listas»',
    'desktop.error.invalidFilterEntity.steps.2':
      'Revise los usuarios, grupos y organizaciones especificados en la condición de filtro',
    'desktop.error.invalidFilterEntity.steps.3':
      'Elimine de la condición el usuario, grupo u organización eliminado, o cambie la condición',
    'desktop.error.invalidFilterEntity.steps.4':
      'Guarde la configuración y actualice la aplicación',
    'desktop.error.invalidFilterEntity.note':
      'Las listas estándar de kintone no muestran ningún error en este caso, por lo que la condición incorrecta puede pasar desapercibida.',

    'desktop.bulkUpdate.title': 'Actualización masiva de registros',
    'desktop.bulkUpdate.targetRecordsCount': 'Registros objetivo: {0}',
    'desktop.bulkUpdate.field': 'Campo a actualizar',
    'desktop.bulkUpdate.value': 'Valor',
    'desktop.bulkUpdate.valueHint': 'Todos los registros objetivo se actualizarán a este valor',
    'desktop.bulkUpdate.clearValue': 'Borrar valor',
    'desktop.bulkUpdate.cancel': 'Cancelar',
    'desktop.bulkUpdate.button': 'Actualización masiva',
    'desktop.bulkUpdate.success': 'Se actualizaron {0} registro(s)',
    'desktop.bulkUpdate.partialFailureWarning':
      'Es posible que algunos registros ya se hayan actualizado. Vuelva a cargar la lista para comprobar el estado más reciente.',
    'desktop.bulkUpdate.notReady':
      'La actualización masiva no está disponible hasta que se carguen todos los registros. Espere a que se confirme el número de registros objetivo.',
    'desktop.bulkUpdate.reloadRequired':
      'La actualización masiva no está disponible porque no se pudieron cargar los registros más recientes. Vuelva a cargar la lista.',
    'desktop.bulkUpdate.confirmMessage':
      'El campo "{1}" de {0} registro(s) se actualizará al siguiente valor. Esta acción no se puede deshacer.',
    'desktop.bulkUpdate.confirmClearMessage':
      'Se vaciará el campo "{1}" de {0} registro(s). Esta acción no se puede deshacer.',
    'desktop.bulkUpdate.confirmButton': 'Actualizar {0} registro(s)',
    'desktop.bulkUpdate.back': 'Volver',
    'desktop.bulkUpdate.next': 'Revisar',

    'common.auth.serverError':
      'Ocurrió un error del servidor. Póngase en contacto con el administrador.',
    'common.auth.licenseExpired': 'La licencia ha expirado.',
    'common.auth.licenseInvalid': 'La licencia es inválida',
    'common.config.plusOnly': 'Esta función solo está disponible en el complemento Smart View Plus',
    'common.config.freeEdition.singleInputOnly':
      'En la versión gratuita solo se puede configurar un formulario de filtrado',
    'common.config.freeEdition.singleRuleOnly':
      'En la versión gratuita solo se puede configurar una regla de formato',
    'common.config.freeEdition.singleMinigraphOnly':
      'En la versión gratuita los minigráficos solo se pueden habilitar en un campo',
    'config.app.form.view-fields.minigraph.title': 'Minigráfico',
    'config.app.form.view-fields.minigraph.description':
      'Muestra la subtabla como un gráfico simple en lugar de una tabla.',
    'config.app.form.view-fields.minigraph.label': 'Mostrar minigráfico',
    'config.app.form.view-fields.minigraph.graphType.label': 'Tipo de gráfico',
    'config.app.form.view-fields.minigraph.valueField.label': 'Campo a usar como valor',
    'config.app.form.view-fields.minigraph.labelField.label': 'Campo a usar como etiqueta',
    'config.app.form.view-fields.minigraph.graphType.bar': 'Gráfico de barras',
    'config.app.form.view-fields.minigraph.graphType.stackedBar':
      'Gráfico de barras apiladas (horizontal)',
    'config.app.form.view-fields.minigraph.graphType.pie': 'Gráfico circular',
    'config.app.form.bulkUpdate.title': 'Configuración de actualización masiva',
    'config.app.form.isBulkUpdateEnabled.description':
      'Podrá actualizar de forma masiva registros filtrados. Solo los usuarios con permisos de edición sobre los registros podrán actualizarlos.',
    'config.app.form.isBulkUpdateEnabled.label': 'Habilitar la función de actualización masiva',
    'config.app.form.isBulkUpdaterControlEnabled.title': 'Restricciones de actualización masiva',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      'Además de la configuración de permisos estándar de la aplicación, puede establecer permisos de actualización masiva únicos para el complemento. Si esta configuración está habilitada, solo los usuarios especificados podrán usar la función.',
    'config.app.form.isBulkUpdaterControlEnabled.label':
      'Restringir usuarios que pueden actualizar masivamente',
    'config.app.form.bulkUpdaters.title': 'Usuarios que pueden actualizar masivamente',
    'config.app.form.bulkUpdaters.description':
      'Establezca los usuarios que pueden actualizar masivamente. Solo los usuarios, grupos y organizaciones especificados pueden usar la función de actualización masiva.',
    'config.app.form.isViewFieldsControlEnabled.title':
      'Control sobre los campos de visualización en pantalla',
    'config.error.migration.title': 'Error de carga de configuración',
    'config.error.migration.description':
      'Ocurrió un error al cargar la configuración del complemento guardada. Es posible que la configuración esté dañada o que haya fallado la migración desde una versión anterior.',
    'config.error.migration.errorDetails': 'Detalles del error',
    'config.error.migration.recoverySteps': 'Para resolver este problema, siga estos pasos:',
    'config.error.migration.step1':
      'Haga clic en el botón "Restablecer configuración" para restaurar la configuración inicial',
    'config.error.migration.step2': 'Vuelva a configurar los ajustes necesarios',
    'config.error.migration.step3': 'Haga clic en el botón "Guardar" para guardar la configuración',
    'config.error.migration.resetButton': 'Restablecer configuración',
    'config.error.migration.resetSuccess':
      'La configuración se ha restablecido. Vuelva a configurar y guarde.',
    'config.error.migration.resetFailed':
      'Error al restablecer la configuración. Vuelva a cargar la página e inténtelo de nuevo.',
  },
  /** 中国語（簡体字） */
  zh: {
    'common.close': '关闭',
    'common.autocomplete.options.appName': '应用: {0}',
    'common.autocomplete.options.fieldCode': '代码: {0}',

    'common.loading.retry': '重试中',
    'common.error.occurred': '发生错误',
    'common.error.hints': '错误解决提示',
    'common.error.retry.title': '重试处理',
    'common.error.retry.description': '点击下方的"重试"按钮重新执行处理。',
    'common.error.retry.button': '重试',
    'common.error.latestVersion.title': '安装最新版本的插件',
    'common.error.latestVersion.description1': '安装最新版本的插件可能会解决问题。',
    'common.error.latestVersion.description2': '从下方链接下载最新版本并重新安装。',
    'common.error.latestVersion.button': '下载最新版本',
    'common.error.updateSettings.title': '更新插件设置',
    'common.error.updateSettings.description':
      '保存的插件设置可能已过时。请按照以下步骤更新插件设置。',
    'common.error.updateSettings.steps.1': '打开插件设置屏幕',
    'common.error.updateSettings.steps.2': '不更改设置，点击"保存"按钮',
    'common.error.updateSettings.steps.3': '更新应用',
    'common.error.updateSettings.steps.4': '检查操作是否有改善',
    'common.error.updateSettings.steps.5': '-- 如果操作没有改善，请执行以下附加步骤 --',
    'common.error.updateSettings.steps.6': '再次打开插件设置屏幕，点击设置屏幕右下角的重置按钮',
    'common.error.updateSettings.steps.7': '进行必要设置，点击"保存"按钮',
    'common.error.updateSettings.steps.8': '更新应用',
    'common.error.updateSettings.steps.9': '检查操作是否有改善',
    'common.error.inquiry.title': '联系我们',
    'common.error.inquiry.description':
      '如果尝试上述所有方法后问题仍然存在，请联系开发者并提供以下错误详情。',
    'common.error.inquiry.button': '联系',
    'common.error.pluginId': '插件ID',
    'common.error.pluginName': '插件名称',
    'common.error.version': '版本',
    'common.error.errorMessage': '错误消息',
    'common.error.unknownError': '未知错误',
    'common.error.errorStack': '错误堆栈',
    'common.error.errorDetails': '错误详情',

    'common.config.resetButton.tooltip': '重置插件设置',
    'common.config.resetDialog.title': '重置设置',
    'common.config.resetDialog.message': '这将把插件设置重置为初始状态。您确定吗？',
    'common.config.resetDialog.execute': '执行',
    'common.config.resetDialog.cancel': '取消',
    'common.config.resetSuccess': '设置重置成功',

    'common.userType.user': '用户',
    'common.userType.group': '组',
    'common.userType.organization': '组织',
    'common.userType.userName': '用户名',
    'common.userType.groupName': '组名',
    'common.userType.organizationName': '组织名',

    'common.tooltip.recordDetail': '记录详情',
    'common.tooltip.recordEdit': '编辑记录',
    'common.tooltip.recordDelete': '删除记录',
    'common.tooltip.lookupCopyField': '此字段无法编辑，因为它设置为查找字段的复制目标',
    'common.tooltip.noEditPermission': '无编辑权限',
    'common.tooltip.add': '添加',
    'common.tooltip.delete': '删除',

    'common.cache.inProgress': '缓存正在进行中。可能仍有符合条件的记录存在。',
    'common.rows': '{0}行',
    'common.reload': '重新加载',

    'config.app.root.loading': '正在等待页面渲染',
    'config.app.config.loading': '正在获取配置信息',
    'config.app.form.tabs.basic': '基本设置',
    'config.app.form.tabs.appearance': '显示与外观',
    'config.app.form.tabs.operations': '数据操作',
    'config.app.form.tabs.search': '搜索设置',
    'config.app.form.tabs.advanced': '高级设置',
    'config.app.form.view-id.title': '显示表格的列表设置',
    'config.app.form.view-id.description.1':
      '请选择要实现搜索功能的列表。可选择的列表仅限于显示形式为"自定义"的列表。要更改此设置，需要系统管理权限。',
    'config.app.form.view-id.label': '列表名称',
    'config.app.form.view-id.error.title': '获取列表失败。请检查kintone的设置。',
    'config.app.form.view-fields.title': '表格中显示字段的设置',
    'config.app.form.view-fields.description.1':
      '设置在列表中显示的字段。搜索表单中输入的值仅会搜索此设置中选择的字段。',
    'config.app.form.view-fields.description.2':
      '如果指定的显示宽度低于标题的字符宽度，显示可能会被截断。如果将显示宽度设置为0，宽度将根据内容自动调整。',
    'config.app.form.view-fields.fieldCode.label': '目标字段',
    'config.app.form.view-fields.width.label': '显示宽度',
    'config.app.form.view-fields.tooltip.showDetail': '打开此字段的详细设置',
    'config.app.form.view-fields.tooltip.addField': '添加显示字段',
    'config.app.form.view-fields.tooltip.deleteField': '删除此显示字段',
    'config.app.form.view-fields.detailSetting.title': '{0} 的详细设置',
    'config.app.form.view-fields.isEditable.title': '编辑页面的显示',
    'config.app.form.view-fields.isEditable.description': '如果关闭开关，编辑页面将不会显示。',
    'config.app.form.view-fields.isEditable.label': '在编辑页面显示',
    'config.app.form.view-fields.displayName.title': '显示名称',
    'config.app.form.view-fields.displayName.description':
      '如果设置了值，将显示此值而不是标准字段名称。',
    'config.app.form.view-fields.displayName.label': '显示名称',
    'config.app.form.view-fields.nowrap.title': '换行设置',
    'config.app.form.view-fields.nowrap.description':
      '仅在设置了字段宽度时有效。如果关闭开关，文本将会换行显示。如果打开开关，文本将不会换行，超出宽度时将显示滚动条。',
    'config.app.form.view-fields.nowrap.label': '不换行显示单元格内的文本',
    'config.app.form.view-fields.maxHeight.title': '单元格高度限制',
    'config.app.form.view-fields.maxHeight.description':
      '设置单元格的最大高度。如果设置了值，即使字段值为多行，单元格高度也保持固定，并显示垂直滚动条。如果留空，单元格高度会自动扩展。',
    'config.app.form.view-fields.maxHeight.label': '最大高度（像素）',
    'config.app.form.view-type.title': '显示类型设置',
    'config.app.form.view-type.description.1':
      '设置记录的显示形式。如果选择卡片类型，将从显示字段中引用第一个附件字段作为图片。',
    'config.app.form.view-type.label': '显示类型',
    'config.app.form.view-type.table': '表格形式',
    'config.app.form.view-type.card': '卡片形式',
    'config.app.form.isViewTypeControlEnabled.description':
      '如果启用此设置，将显示一个表单，可以更改列表的显示类型。',
    'config.app.form.isViewTypeControlEnabled.label': '允许从列表中更改显示类型',
    'config.app.form.table-density.title': '表格间距设置',
    'config.app.form.table-density.description.1':
      '设置表格的间距布局。标准保持当前间距，紧凑减小间距并显示行分隔线。',
    'config.app.form.table-density.label': '表格间距',
    'config.app.form.table-density.default': '标准',
    'config.app.form.table-density.compact': '紧凑',
    'config.app.form.isTableDensityControlShown.description':
      '如果启用此设置，列表上会显示用于切换表格间距的按钮。',
    'config.app.form.isTableDensityControlShown.label': '允许从列表中更改表格间距',
    'config.app.form.paginationChunk.label': '每页显示记录数',
    'config.app.form.isPaginationChunkControlShown.description':
      '如果启用此设置，将显示一个表单，可以更改每页显示的记录数。',
    'config.app.form.isPaginationChunkControlShown.label': '允许从列表中更改显示记录数',
    'config.app.form.pagination.title': '分页设置',
    'config.app.form.pagination.description.1':
      '可以更改每页显示的记录数。在低规格环境中，通过减少显示记录数可以提高性能。',
    'config.app.form.sortCriteria.title': '列表排序条件设置',
    'config.app.form.isViewSortConditionEnabled.description':
      '设置是否将目标列表的排序条件应用于插件列表。如果禁用此设置，插件列表将始终从最新记录开始显示。',
    'config.app.form.isViewSortConditionEnabled.label': '启用列表排序条件',
    'config.app.form.isSortable.title': '项目排序设置',
    'config.app.form.isSortable.description':
      '如果启用此设置，可以通过点击列表标题对记录进行升序或降序排序。某些字段类型可能无法排序。',
    'config.app.form.isSortable.label': '启用项目排序',
    'config.app.form.csvExport.title': 'CSV导出设置',
    'config.app.form.csvExport.description':
      '如果启用此设置，列表中将显示CSV导出按钮。导出的列表将根据搜索表单中输入的值进行筛选。请注意，与kintone标准的CSV导出功能不兼容。',
    'config.app.form.isCsvExportEnabled.label': '启用CSV导出功能',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'CSV下载限制',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      '除了应用标准权限设置外，还可以设置插件独有的CSV下载权限。如果启用此设置，除指定用户外，其他用户将无法使用插件的CSV下载功能。',
    'config.app.form.isCsvDownloaderControlEnabled.label': '限制可以下载CSV的用户',
    'config.app.form.csvDownloaders.title': '可以下载CSV的用户',
    'config.app.form.csvDownloaders.description':
      '设置可以下载CSV的用户。只有指定的用户、群组和组织才能使用插件的CSV下载功能。',
    'config.app.form.editFeatures.title': '编辑功能设置',
    'config.app.form.isEditable.description':
      '除部分字段外，可以从列表中编辑记录的各个字段。只有对记录具有编辑权限的用户才能进行编辑。',
    'config.app.form.isEditable.label': '启用列表编辑',
    'config.app.form.isInlineCellEditingEnabled.description':
      '双击单元格即可对该字段进行内联编辑。此设置仅在启用"启用列表编辑"时有效。',
    'config.app.form.isInlineCellEditingEnabled.label': '启用双击单元格内联编辑',
    'config.app.form.isEditorControlEnabled.title': '编辑功能限制',
    'config.app.form.isEditorControlEnabled.description':
      '除了应用标准权限设置外，还可以设置插件独有的编辑权限。如果启用此设置，除指定用户外，其他用户将无法使用插件的编辑功能。不会影响kintone标准的详细页面编辑。',
    'config.app.form.isEditorControlEnabled.label': '限制可编辑用户',
    'config.app.form.editors.title': '可编辑用户',
    'config.app.form.editors.description':
      '设置可编辑的用户。只有指定的用户、组和组织才能使用插件的编辑功能。不会影响kintone标准的记录编辑功能。',
    'config.form.user.type.user': '用户',
    'config.form.user.type.group': '组',
    'config.form.user.type.organization': '组织',
    'config.form.user.label.user': '用户名',
    'config.form.user.label.group': '组名',
    'config.form.user.label.organization': '组织名',
    'config.form.permission.scope': '权限范围',
    'config.app.form.deleteFeatures.title': '删除功能设置',
    'config.app.form.isDeletable.description':
      '可以从列表中删除记录。只有对记录具有删除权限的用户才能进行删除。',
    'config.app.form.isDeletable.label': '启用列表删除',
    'config.app.form.isDeleterControlEnabled.title': '删除功能限制',
    'config.app.form.isDeleterControlEnabled.description':
      '除了应用标准权限设置外，还可以设置插件独有的删除权限。如果启用此设置，除指定用户外，其他用户将无法使用插件的删除功能。不会影响kintone标准的删除功能。',
    'config.app.form.isDeleterControlEnabled.label': '限制可删除用户',
    'config.app.form.deleters.title': '可删除用户',
    'config.app.form.deleters.description':
      '设置可删除的用户。只有指定的用户、组和组织才能使用插件的删除功能。不会影响kintone标准的记录删除功能。',
    'config.app.form.extractedInputs.title': '附加搜索表单',
    'config.app.form.extractedInputs.description':
      '除了插件标准的全字段搜索表单外，还可以添加仅针对特定字段的搜索表单。添加的搜索表单可以与全字段搜索表单一起使用。',
    'config.app.form.extractedInputs.type.label': '搜索类型',
    'config.app.form.extractedInputs.type.text': '文本',
    'config.app.form.extractedInputs.type.dropdown': '下拉菜单',
    'config.app.form.extractedInputs.type.date': '日期',
    'config.app.form.extractedInputs.type.month': '月份',
    'config.app.form.extractedInputs.type.year': '年份',
    'config.app.form.extractedInputs.fieldCode.label': '目标字段',
    'config.app.form.extractedInputs.tooltip.addField': '添加显示字段',
    'config.app.form.extractedInputs.tooltip.deleteField': '删除此显示字段',
    'config.app.form.advancedSettings.title': '高级选项',
    'config.app.form.fuzzySearch.title': '模糊搜索设置',
    'config.app.form.isCaseSensitive.label': '筛选时区分字母大小写',
    'config.app.form.isKatakanaSensitive.label': '筛选时区分片假名和平假名',
    'config.app.form.isHankakuKatakanaSensitive.label': '筛选时区分半角片假名和全角片假名',
    'config.app.form.isZenkakuEisujiSensitive.label': '筛选时区分全角英数字和半角英数字',
    'config.app.form.isHebonSensitive.label': '筛选时区分字母（罗马字）和假名',
    'config.app.form.searchSettings.title': '搜索设置',
    'config.app.form.isAllFieldsSearchEnabled.label': '搜索所有字段',
    'config.app.form.isAllFieldsSearchEnabled.description':
      '启用后，未配置为显示字段的字段也将包含在搜索中。对于具有许多字段的应用程序，这可能会降低性能。',
    'config.app.form.isViewFieldsControlEnabled.label': '允许在屏幕上添加/删除显示字段',
    'config.app.form.isViewFieldsControlEnabled.description':
      '启用后，列表屏幕上将显示"字段设置"按钮，允许用户动态更改显示的字段。启用此选项将获取所有字段。',
    'config.app.form.frozenFieldCount.title': '固定列',
    'config.app.form.frozenFieldCount.description':
      '从左侧固定指定数量的字段列。固定列在水平滚动时始终保持可见。',
    'config.app.form.frozenFieldCount.label': '固定列数',
    'config.app.form.frozenFieldCount.none': '无',
    'config.app.form.formatRules.title': '条件格式',
    'config.app.form.formatRules.description':
      '设置根据字段值更改行或单元格背景色和字体颜色的规则。当多个规则应用于同一目标时，后面的规则优先。',
    'config.app.form.formatRules.fieldCode.label': '评估字段',
    'config.app.form.formatRules.conditionType.label': '条件',
    'config.app.form.formatRules.conditionType.always': '始终应用',
    'config.app.form.formatRules.conditionType.empty': '为空时',
    'config.app.form.formatRules.conditionType.full': '不为空时',
    'config.app.form.formatRules.conditionType.equal': '等于',
    'config.app.form.formatRules.conditionType.notEqual': '不等于',
    'config.app.form.formatRules.conditionType.greater': '大于',
    'config.app.form.formatRules.conditionType.less': '小于',
    'config.app.form.formatRules.conditionType.includes': '包含',
    'config.app.form.formatRules.conditionType.notIncludes': '不包含',
    'config.app.form.formatRules.conditionValue.label': '比较值',
    'config.app.form.formatRules.targetType.label': '应用对象',
    'config.app.form.formatRules.targetType.row': '整行',
    'config.app.form.formatRules.targetType.cell': '特定单元格',
    'config.app.form.formatRules.targetFieldCode.label': '目标单元格字段',
    'config.app.form.formatRules.targetFieldCode.fileIcon': '文件图标（第一列）',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon': '编辑/删除图标（最后一列）',
    'config.app.form.formatRules.backgroundColor.label': '背景色',
    'config.app.form.formatRules.fontColor.label': '字体颜色',
    'config.app.form.formatRules.conditionType.dateEqual': '日期等于',
    'config.app.form.formatRules.conditionType.dateNotEqual': '日期不等于',
    'config.app.form.formatRules.conditionType.dateBefore': '日期早于',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': '日期早于或等于',
    'config.app.form.formatRules.conditionType.dateAfter': '日期晚于',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': '日期晚于或等于',
    'config.app.form.formatRules.dateValueType.label': '日期指定方式',
    'config.app.form.formatRules.dateValueType.fixed': '指定日期',
    'config.app.form.formatRules.dateValueType.relative': '相对天数',
    'config.app.form.formatRules.dateValueType.preset': '预设',
    'config.app.form.formatRules.dateValue.label': '日期',
    'config.app.form.formatRules.dateRelativeValue.label': '值',
    'config.app.form.formatRules.dateRelativeUnit.label': '单位',
    'config.app.form.formatRules.dateRelativeUnit.day': '天',
    'config.app.form.formatRules.dateRelativeUnit.month': '月',
    'config.app.form.formatRules.dateRelativeUnit.year': '年',
    'config.app.form.formatRules.datePreset.label': '预设',
    'config.app.form.formatRules.datePreset.today': '今天',
    'config.app.form.formatRules.datePreset.yesterday': '昨天',
    'config.app.form.formatRules.datePreset.tomorrow': '明天',
    'config.app.form.formatRules.datePreset.lastWeek': '上周',
    'config.app.form.formatRules.datePreset.thisWeek': '本周',
    'config.app.form.formatRules.datePreset.nextWeek': '下周',
    'config.app.form.formatRules.datePreset.lastMonth': '上月',
    'config.app.form.formatRules.datePreset.thisMonth': '本月',
    'config.app.form.formatRules.datePreset.nextMonth': '下月',
    'config.app.form.formatRules.datePreset.lastYear': '去年',
    'config.app.form.formatRules.datePreset.thisYear': '今年',
    'config.app.form.formatRules.datePreset.nextYear': '明年',
    'config.app.form.formatRules.conditionType.selectIncludes': '包含以下任意一项',
    'config.app.form.formatRules.conditionType.selectNotIncludes': '不包含以下任何一项',
    'config.app.form.formatRules.selectValues.label': '选项',
    'config.app.form.pageTransition.title': '页面跳转设置',
    'config.app.form.isOpenInNewTab.label': '在新标签页中打开记录详细页面',
    'config.app.form.recordCache.title': '缓存设置',
    'config.app.form.recordCache.description':
      '将应用记录、字段定义和表单布局缓存到浏览器(IndexedDB)中,下次访问时立即显示列表,并在后台自动同步到最新状态。可减少API调用次数并提升显示速度。',
    'config.app.form.isRecordCacheEnabled.label': '缓存记录以加快显示速度',
    'desktop.recordCache.staleWarning': '显示内容可能已过期。请重新加载以确认最新状态。',
    'config.app.form.joinConditions.title': 'JOIN - 与其他应用的连接条件设置',
    'config.app.form.joinConditions.description':
      '可以基于特定键引用其他应用的记录。启用连接设置后，可以在"表格中显示字段的设置"中添加连接应用的字段。在当前版本中，每个记录将引用与键信息匹配的第一个记录。',

    'config.app.form.createViewButton.label': '创建新列表',
    'config.app.toast.createView': '已创建列表',
    'config.app.toast.createViewFailed': '创建列表失败',
    'config.app.form.importViewFieldsButton.label': '从kintone标准列表导入',
    'config.app.form.importViewFields.dialog.title': '选择要导入字段信息的列表',

    'config.error.appInfoRetrievalFailedError': '获取应用信息失败',
    'config.error.root-not-found': `插件的HTML中不存在根元素。要渲染插件设置，需要一个id="settings"的元素。`,
    'config.app.sidebar.append-button.label': '新设置',
    'config.app.sidebar.label.heading': '设置',
    'config.app.sidebar.label.default': '未设置',
    'config.app.sidebar.toast.delete': '已删除设置信息',
    'config.app.sidebar.toast.copy': '已复制设置信息',
    'config.app.sidebar.toast.paste': '已粘贴设置信息',
    'config.app.sidebar.toast.paste.failure': '设置信息格式不正确',
    'config.app.sidebar.toast.paste.error.validation': '设置信息格式不正确',

    'config.toast.save': '已保存设置',
    'config.toast.reset': '已重置设置',
    'config.toast.import': '已导入设置信息',
    'config.toast.export': '已导出插件设置信息',
    'config.error.import': '导入设置信息失败，请检查文件是否有误',
    'config.error.export': '导出插件设置信息失败。请联系插件开发者。',
    'config.error.migration.title': '配置加载错误',
    'config.error.migration.description':
      '加载已保存的插件配置时发生错误。设置可能已损坏，或者从旧版本的迁移可能失败。',
    'config.error.migration.errorDetails': '错误详情',
    'config.error.migration.recoverySteps': '要解决此问题，请执行以下步骤：',
    'config.error.migration.step1': '点击"重置设置"按钮将设置恢复为默认值',
    'config.error.migration.step2': '重新配置必要的设置',
    'config.error.migration.step3': '点击"保存"按钮保存设置',
    'config.error.migration.resetButton': '重置设置',
    'config.error.migration.resetSuccess': '设置已重置。请重新配置并保存。',
    'config.error.migration.resetFailed': '重置设置失败。请重新加载页面后重试。',

    'desktop.app.empty.title': '未找到符合条件的记录。',
    'desktop.app.empty.description.1': '除了输入的搜索条件，还应用了列表的筛选条件。',
    'desktop.app.empty.description.2': '如果找不到您要找的记录，请检查筛选条件。',
    'config.app.form.hiddenUntilSearched.title': '打开列表时的显示',
    'config.app.form.hiddenUntilSearched.description':
      '启用此选项后，在搜索框或附加搜索表单中输入值之前，列表中不会显示记录。在输入搜索条件之前，也无法使用CSV导出和批量更新。如果为附加搜索表单设置了默认值，则会显示按默认值筛选的结果。此选项仅省略显示，并不限制对记录的访问。如需限制访问，请设置应用的访问权限。',
    'config.app.form.isHiddenUntilSearched.label': '在输入搜索条件之前不显示记录',
    'desktop.app.searchPrompt.title': '请输入搜索条件',
    'desktop.app.searchPrompt.description': '输入搜索条件后，将显示符合条件的记录。',
    'desktop.app.searchPrompt.loading': '正在准备搜索结果…',
    'desktop.app.searchPrompt.reload': '无法获取搜索所需的记录。请重新加载页面。',
    'desktop.app.editor.title': '编辑记录',
    'desktop.app.editor.save': '保存',
    'desktop.app.editor.cancel': '取消',
    'desktop.app.discardConfirm.title': '放弃更改？',
    'desktop.app.discardConfirm.description': '未保存的内容将会丢失。',
    'desktop.app.discardConfirm.continue': '继续编辑',
    'desktop.app.discardConfirm.discard': '放弃并关闭',
    'desktop.app.inlineEditor.hint': 'Enter 保存 / Esc 取消',
    'desktop.app.inlineEditor.hintSelect': '点击外部保存 / Esc 取消',
    'desktop.app.inlineEditor.saveFailed': '保存失败。请修改值后保存，或按 Esc 取消。',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter 保存 / Esc 取消',
    'desktop.app.editor.lookup.success': '已从引用源获取数据',
    'desktop.app.toast.recordUpdated': '记录已更新',
    'desktop.app.toast.partialRecordUpdated': '记录已更新，但{0}条记录无法更新（{1}）',
    'desktop.app.toast.recordUpdateFailed': '记录更新失败',
    'desktop.app.toast.recordUpdateFailedWithMessage': '记录更新失败（{0}）',
    'desktop.app.toast.recordDeleted': '记录已删除',
    'desktop.app.toast.recordDeleteFailed': '记录删除失败',
    'desktop.app.toast.csvExport': '已导出CSV',
    'desktop.app.toast.csvExportFailed': 'CSV导出失败',
    'desktop.app.toast.pluginConditionRetrievalError': '获取插件设置信息失败',
    'desktop.app.toast.recordNotFound': '由于目标记录不存在，无法导出CSV。',
    'desktop.app.tooltip.csvExport': '根据当前搜索条件导出CSV文件',
    'desktop.app.tableDensity.label': '表格间距',
    'desktop.app.tableDensity.default': '标准布局',
    'desktop.app.tableDensity.compact': '紧凑布局',
    'desktop.error.domainCursorCreationLimitReachedError':
      '已达到当前域的游标创建上限。请稍后再试。',
    'desktop.error.appInfoRetrievalFailedError': '获取应用信息失败',
    'desktop.error.unknownError': '发生错误。请稍后再试。',
    'desktop.error.view.title': '发生错误',
    'desktop.error.view.reload': '重新加载',
    'desktop.error.view.detailSummary': '显示错误详情',
    'desktop.error.invalidFilterEntity.title': '列表的筛选条件中指定了不存在的用户',
    'desktop.error.invalidFilterEntity.description':
      '由于此列表筛选条件中指定的用户、组织或群组已被删除，无法获取记录。',
    'desktop.error.invalidFilterEntity.stepsTitle': '解决方法（需要应用的管理权限）',
    'desktop.error.invalidFilterEntity.steps.1': '打开应用设置，从「列表」中打开此列表的设置',
    'desktop.error.invalidFilterEntity.steps.2': '确认筛选条件中指定的用户、群组和组织',
    'desktop.error.invalidFilterEntity.steps.3':
      '将已删除的用户、群组或组织从条件中移除，或更改为其他条件',
    'desktop.error.invalidFilterEntity.steps.4': '保存设置并更新应用',
    'desktop.error.invalidFilterEntity.note':
      '在 kintone 标准列表中不会出现错误，因此该条件问题不易被察觉，请注意。',

    'desktop.bulkUpdate.title': '批量更新记录',
    'desktop.bulkUpdate.targetRecordsCount': '目标记录数: {0}',
    'desktop.bulkUpdate.field': '要更新的字段',
    'desktop.bulkUpdate.value': '值',
    'desktop.bulkUpdate.valueHint': '所有目标记录将被更新为此值',
    'desktop.bulkUpdate.clearValue': '清除值',
    'desktop.bulkUpdate.cancel': '取消',
    'desktop.bulkUpdate.button': '批量更新',
    'desktop.bulkUpdate.success': '已更新{0}条记录',
    'desktop.bulkUpdate.partialFailureWarning':
      '部分记录可能已更新。请重新加载列表以确认最新状态。',
    'desktop.bulkUpdate.notReady': '在所有记录加载完成之前无法执行批量更新。请等待目标记录数确定。',
    'desktop.bulkUpdate.reloadRequired': '由于无法获取最新记录，无法执行批量更新。请重新加载列表。',
    'desktop.bulkUpdate.confirmMessage': '将把 {0} 条记录的「{1}」更新为以下值。此操作无法撤销。',
    'desktop.bulkUpdate.confirmClearMessage': '将清空 {0} 条记录的「{1}」。此操作无法撤销。',
    'desktop.bulkUpdate.confirmButton': '更新 {0} 条记录',
    'desktop.bulkUpdate.back': '返回',
    'desktop.bulkUpdate.next': '确认内容',

    'common.auth.serverError': '发生服务器错误。请联系管理员。',
    'common.auth.licenseExpired': '许可证已过期。',
    'common.auth.licenseInvalid': '许可证无效',
    'common.config.plusOnly': '此功能仅在 Smart View Plus 插件中可用',
    'common.config.freeEdition.singleInputOnly': '免费版仅可设置 1 个筛选表单',
    'common.config.freeEdition.singleRuleOnly': '免费版仅可设置 1 条格式规则',
    'common.config.freeEdition.singleMinigraphOnly': '免费版仅可为 1 个字段启用迷你图表',
    'config.app.form.view-fields.minigraph.title': '迷你图',
    'config.app.form.view-fields.minigraph.description': '将子表显示为简单的图表而不是表格。',
    'config.app.form.view-fields.minigraph.label': '显示迷你图',
    'config.app.form.view-fields.minigraph.graphType.label': '图表类型',
    'config.app.form.view-fields.minigraph.valueField.label': '用作值的字段',
    'config.app.form.view-fields.minigraph.labelField.label': '用作标签的字段',
    'config.app.form.view-fields.minigraph.graphType.bar': '柱状图',
    'config.app.form.view-fields.minigraph.graphType.stackedBar': '堆叠柱状图（水平）',
    'config.app.form.view-fields.minigraph.graphType.pie': '饼图',
    'config.app.form.bulkUpdate.title': '批量更新设置',
    'config.app.form.isBulkUpdateEnabled.description':
      '您可以对过滤后的记录进行批量更新。只有对记录具有编辑权限的用户才能对其进行更新。',
    'config.app.form.isBulkUpdateEnabled.label': '启用批量更新功能',
    'config.app.form.isBulkUpdaterControlEnabled.title': '批量更新功能限制',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      '除了应用标准权限设置外，您还可以设置插件独有的批量更新权限。如果启用此设置，指定用户以外的用户将无法使用该功能。',
    'config.app.form.isBulkUpdaterControlEnabled.label': '限制可以批量更新的用户',
    'config.app.form.bulkUpdaters.title': '可以批量更新的用户',
    'config.app.form.bulkUpdaters.description':
      '设置可以批量更新的用户。只有指定的用户、群组和组织才能使用插件的批量更新功能。',
    'config.app.form.extractedInputs.type.multiSelect': '多选',
    'config.app.form.isViewFieldsControlEnabled.title': '在屏幕上控制显示字段',
    'config.error.appViewsRetrievalFailedError': '获取应用视图信息失败',
  },
  /** 中国語（繁体字） */
  'zh-TW': {
    'common.close': '關閉',
    'common.autocomplete.options.appName': '應用: {0}',
    'common.autocomplete.options.fieldCode': '代碼: {0}',

    'common.loading.retry': '重試中',
    'common.error.occurred': '發生錯誤',
    'common.error.hints': '錯誤解決提示',
    'common.error.retry.title': '重試處理',
    'common.error.retry.description': '點擊下方的「重試」按鈕重新執行處理。',
    'common.error.retry.button': '重試',
    'common.error.latestVersion.title': '安裝最新版本的插件',
    'common.error.latestVersion.description1': '安裝最新版本的插件可能會解決問題。',
    'common.error.latestVersion.description2': '從下方連結下載最新版本並重新安裝。',
    'common.error.latestVersion.button': '下載最新版本',
    'common.error.updateSettings.title': '更新插件設定',
    'common.error.updateSettings.description':
      '保存的插件設定可能已過時。請按照以下步驟更新插件設定。',
    'common.error.updateSettings.steps.1': '打開插件設定畫面',
    'common.error.updateSettings.steps.2': '不更改設定，點擊「保存」按鈕',
    'common.error.updateSettings.steps.3': '更新應用',
    'common.error.updateSettings.steps.4': '檢查操作是否有改善',
    'common.error.updateSettings.steps.5': '-- 如果操作沒有改善，請執行以下附加步驟 --',
    'common.error.updateSettings.steps.6': '再次打開插件設定畫面，點擊設定畫面右下角的重置按鈕',
    'common.error.updateSettings.steps.7': '進行必要設定，點擊「保存」按鈕',
    'common.error.updateSettings.steps.8': '更新應用',
    'common.error.updateSettings.steps.9': '檢查操作是否有改善',
    'common.error.inquiry.title': '聯繫我們',
    'common.error.inquiry.description':
      '如果嘗試上述所有方法後問題仍然存在，請聯繫開發者並提供以下錯誤詳情。',
    'common.error.inquiry.button': '聯繫',
    'common.error.pluginId': '插件ID',
    'common.error.pluginName': '插件名稱',
    'common.error.version': '版本',
    'common.error.errorMessage': '錯誤訊息',
    'common.error.unknownError': '未知錯誤',
    'common.error.errorStack': '錯誤堆疊',
    'common.error.errorDetails': '錯誤詳情',

    'common.config.resetButton.tooltip': '重置插件設定',
    'common.config.resetDialog.title': '重置設定',
    'common.config.resetDialog.message': '這將把插件設定重置為初始狀態。您確定嗎？',
    'common.config.resetDialog.execute': '執行',
    'common.config.resetDialog.cancel': '取消',
    'common.config.resetSuccess': '設定重置成功',

    'common.userType.user': '用戶',
    'common.userType.group': '組',
    'common.userType.organization': '組織',
    'common.userType.userName': '用戶名',
    'common.userType.groupName': '組名',
    'common.userType.organizationName': '組織名',

    'common.tooltip.recordDetail': '記錄詳情',
    'common.tooltip.recordEdit': '編輯記錄',
    'common.tooltip.recordDelete': '刪除記錄',
    'common.tooltip.lookupCopyField': '此字段無法編輯，因為它設置為查找字段的複製目標',
    'common.tooltip.noEditPermission': '無編輯權限',
    'common.tooltip.add': '添加',
    'common.tooltip.delete': '刪除',

    'common.cache.inProgress': '緩存正在進行中。可能仍有符合條件的記錄存在。',
    'common.rows': '{0}行',
    'common.reload': '重新載入',

    'config.app.root.loading': '正在等待畫面渲染',
    'config.app.config.loading': '正在獲取設置信息',
    'config.app.form.tabs.basic': '基本設置',
    'config.app.form.tabs.appearance': '顯示與外觀',
    'config.app.form.tabs.operations': '數據操作',
    'config.app.form.tabs.search': '搜索設置',
    'config.app.form.tabs.advanced': '高級設置',
    'config.app.form.view-id.title': '顯示表格的列表設置',
    'config.app.form.view-id.description.1':
      '請選擇要實現搜索功能的列表。可選擇的列表僅限於顯示形式為「自定義」的列表。要更改此設置，需要系統管理權限。',
    'config.app.form.view-id.label': '列表名稱',
    'config.app.form.view-fields.title': '設置表格中顯示的字段',
    'config.app.form.view-fields.description.1':
      '設置在列表中顯示的字段。搜索表單中輸入的值僅針對此設置中選擇的字段進行搜索。',
    'config.app.form.view-fields.description.2':
      '如果指定的顯示寬度低於標題的字寬，顯示可能會被截斷。如果將顯示寬度設置為0，寬度將根據內容自動調整。',
    'config.app.form.view-fields.fieldCode.label': '目標字段',
    'config.app.form.view-fields.width.label': '顯示寬度',
    'config.app.form.view-fields.tooltip.showDetail': '打開此字段的詳細設置',
    'config.app.form.view-fields.tooltip.addField': '添加顯示字段',
    'config.app.form.view-fields.tooltip.deleteField': '刪除此顯示字段',
    'config.app.form.view-fields.detailSetting.title': '{0} 的詳細設置',
    'config.app.form.view-fields.isEditable.title': '在編輯畫面中顯示',
    'config.app.form.view-fields.isEditable.description': '如果關閉開關，則不會在編輯畫面中顯示。',
    'config.app.form.view-fields.isEditable.label': '在編輯畫面中顯示',
    'config.app.form.view-fields.displayName.title': '顯示名稱',
    'config.app.form.view-fields.displayName.description':
      '如果設置了值，將顯示此值而不是標準字段名稱。',
    'config.app.form.view-fields.displayName.label': '顯示名稱',
    'config.app.form.view-fields.nowrap.title': '換行設置',
    'config.app.form.view-fields.nowrap.description':
      '僅在設置了字段寬度時有效。如果關閉開關，超出標準寬度的文本將換行。如果打開開關，文本將不換行，超出標準寬度時將顯示滾動條。',
    'config.app.form.view-fields.nowrap.label': '不換行顯示單元格內的文本',
    'config.app.form.view-fields.maxHeight.title': '單元格高度限制',
    'config.app.form.view-fields.maxHeight.description':
      '設置單元格的最大高度。如果設置了值，即使字段值為多行，單元格高度也保持固定，並顯示垂直滾動條。如果留空，單元格高度會自動擴展。',
    'config.app.form.view-fields.maxHeight.label': '最大高度（像素）',
    'config.app.form.view-type.title': '顯示類型設置',
    'config.app.form.view-type.description.1':
      '設置如何顯示記錄。如果選擇卡片類型，將從顯示字段中參考第一個附件字段作為圖像。',
    'config.app.form.view-type.label': '顯示類型',
    'config.app.form.view-type.table': '表格形式',
    'config.app.form.view-type.card': '卡片形式',
    'config.app.form.isViewTypeControlEnabled.description':
      '如果啟用此設置，將顯示一個表單來更改列表的顯示類型。',
    'config.app.form.isViewTypeControlEnabled.label': '允許從列表中更改顯示類型',
    'config.app.form.table-density.title': '表格間距設定',
    'config.app.form.table-density.description.1':
      '設定表格的間距版面。標準保持目前間距，緊湊會縮小間距並顯示列分隔線。',
    'config.app.form.table-density.label': '表格間距',
    'config.app.form.table-density.default': '標準',
    'config.app.form.table-density.compact': '緊湊',
    'config.app.form.isTableDensityControlShown.description':
      '如果啟用此設定，列表上會顯示用於切換表格間距的按鈕。',
    'config.app.form.isTableDensityControlShown.label': '允許從列表中更改表格間距',
    'config.app.form.paginationChunk.label': '每頁顯示的記錄數',
    'config.app.form.isPaginationChunkControlShown.description':
      '如果啟用此設置，將顯示一個表單來更改每頁顯示的記錄數。',
    'config.app.form.isPaginationChunkControlShown.label': '允許從列表中更改顯示記錄數',
    'config.app.form.pagination.title': '分頁設置',
    'config.app.form.pagination.description.1':
      '可以更改每頁顯示的記錄數。在低規格環境中，減少顯示記錄數可能會提高性能。',
    'config.app.form.sortCriteria.title': '列表排序條件設置',
    'config.app.form.isViewSortConditionEnabled.description':
      '設置是否將目標列表中設置的排序條件應用於插件的列表。如果禁用此設置，插件的列表將始終從最新記錄開始顯示。',
    'config.app.form.isViewSortConditionEnabled.label': '啟用列表排序條件',
    'config.app.form.isSortable.title': '項目排序設置',
    'config.app.form.isSortable.description':
      '如果啟用此設置，可以通過點擊列表標題來按升序或降序排序記錄。某些字段類型可能無法排序。',
    'config.app.form.isSortable.label': '啟用項目排序',
    'config.app.form.csvExport.title': 'CSV導出設置',
    'config.app.form.csvExport.description':
      '如果啟用此設置，列表中將顯示CSV導出按鈕。導出的列表將根據搜索表單中輸入的值進行篩選。請注意，與kintone標準的CSV導出功能不兼容。',
    'config.app.form.isCsvExportEnabled.label': '啟用CSV導出功能',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'CSV下載限制',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      '除了應用的標準權限設置外，還可以設置插件獨有的CSV下載權限。如果啟用此設置，未指定的用戶將無法使用插件的CSV下載功能。',
    'config.app.form.isCsvDownloaderControlEnabled.label': '限制可以下載CSV的用戶',
    'config.app.form.csvDownloaders.title': '可以下載CSV的用戶',
    'config.app.form.csvDownloaders.description':
      '設置可以下載CSV的用戶。只有指定的用戶、群組和組織才能使用插件的CSV下載功能。',
    'config.app.form.editFeatures.title': '編輯功能設置',
    'config.app.form.isEditable.description':
      '除部分字段外，可以從列表中編輯記錄的各個字段。只有對記錄具有編輯權限的用戶才能進行編輯。',
    'config.app.form.isEditable.label': '啟用列表編輯',
    'config.app.form.isInlineCellEditingEnabled.description':
      '雙擊單元格即可對該字段進行內聯編輯。此設置僅在啟用「啟用列表編輯」時有效。',
    'config.app.form.isInlineCellEditingEnabled.label': '啟用雙擊單元格內聯編輯',
    'config.app.form.isEditorControlEnabled.title': '編輯功能限制',
    'config.app.form.isEditorControlEnabled.description':
      '除了應用的標準權限設置外，還可以設置插件獨有的編輯權限。如果啟用此設置，未指定的用戶將無法使用插件的編輯功能。這不會影響kintone標準的詳細畫面編輯。',
    'config.app.form.isEditorControlEnabled.label': '限制可編輯的用戶',
    'config.app.form.editors.title': '可編輯的用戶',
    'config.app.form.editors.description':
      '設置可編輯的用戶。只有指定的用戶、組或組織才能使用插件的編輯功能。這不會影響kintone標準的記錄編輯功能。',
    'config.form.user.type.user': '用戶',
    'config.form.user.type.group': '組',
    'config.form.user.type.organization': '組織',
    'config.form.user.label.user': '用戶名',
    'config.form.user.label.group': '組名',
    'config.form.user.label.organization': '組織名',
    'config.form.permission.scope': '權限範圍',
    'config.app.form.deleteFeatures.title': '刪除功能設置',
    'config.app.form.isDeletable.description':
      '可以從列表中刪除記錄。只有對記錄具有刪除權限的用戶才能進行刪除。',
    'config.app.form.isDeletable.label': '啟用列表刪除',
    'config.app.form.isDeleterControlEnabled.title': '刪除功能限制',
    'config.app.form.isDeleterControlEnabled.description':
      '除了應用的標準權限設置外，還可以設置插件獨有的刪除權限。如果啟用此設置，未指定的用戶將無法使用插件的刪除功能。這不會影響kintone標準的刪除功能。',
    'config.app.form.isDeleterControlEnabled.label': '限制可刪除的用戶',
    'config.app.form.deleters.title': '可刪除的用戶',
    'config.app.form.deleters.description':
      '設置可刪除的用戶。只有指定的用戶、組或組織才能使用插件的刪除功能。這不會影響kintone標準的記錄刪除功能。',
    'config.app.form.extractedInputs.title': '附加搜索表單',
    'config.app.form.extractedInputs.description':
      '除了插件標準的全字段搜索表單外，還可以添加僅針對特定字段的搜索表單。添加的搜索表單可以與全字段搜索表單一起使用。',
    'config.app.form.extractedInputs.type.label': '搜索類型',
    'config.app.form.extractedInputs.type.text': '文本',
    'config.app.form.extractedInputs.type.dropdown': '下拉選單',
    'config.app.form.extractedInputs.type.date': '日期',
    'config.app.form.extractedInputs.type.month': '月份',
    'config.app.form.extractedInputs.type.year': '年份',
    'config.app.form.extractedInputs.fieldCode.label': '目標字段',
    'config.app.form.extractedInputs.tooltip.addField': '添加顯示字段',
    'config.app.form.extractedInputs.tooltip.deleteField': '刪除此顯示字段',
    'config.app.form.advancedSettings.title': '高級選項',
    'config.app.form.fuzzySearch.title': '模糊搜索設置',
    'config.app.form.isCaseSensitive.label': '篩選時區分字母大小寫',
    'config.app.form.isKatakanaSensitive.label': '篩選時區分片假名和平假名',
    'config.app.form.isHankakuKatakanaSensitive.label': '篩選時區分半角片假名和全角片假名',
    'config.app.form.isZenkakuEisujiSensitive.label': '篩選時區分全角英數字和半角英數字',
    'config.app.form.isHebonSensitive.label': '篩選時區分字母（羅馬字）和假名',
    'config.app.form.searchSettings.title': '搜索設置',
    'config.app.form.isAllFieldsSearchEnabled.label': '搜索所有字段',
    'config.app.form.isAllFieldsSearchEnabled.description':
      '啟用後，未配置為顯示字段的字段也將包含在搜索中。對於具有許多字段的應用程式，這可能會降低性能。',
    'config.app.form.isViewFieldsControlEnabled.label': '允許在螢幕上添加/刪除顯示字段',
    'config.app.form.isViewFieldsControlEnabled.description':
      '啟用後，列表螢幕上將顯示「字段設置」按鈕，允許使用者動態更改顯示的字段。啟用此選項將獲取所有字段。',
    'config.app.form.frozenFieldCount.title': '固定列',
    'config.app.form.frozenFieldCount.description':
      '從左側固定指定數量的字段列。固定列在水平滾動時始終保持可見。',
    'config.app.form.frozenFieldCount.label': '固定列數',
    'config.app.form.frozenFieldCount.none': '無',
    'config.app.form.formatRules.title': '條件格式',
    'config.app.form.formatRules.description':
      '設置根據字段值更改行或單元格背景色和字體顏色的規則。當多個規則應用於同一目標時，後面的規則優先。',
    'config.app.form.formatRules.fieldCode.label': '評估字段',
    'config.app.form.formatRules.conditionType.label': '條件',
    'config.app.form.formatRules.conditionType.always': '始終應用',
    'config.app.form.formatRules.conditionType.empty': '為空時',
    'config.app.form.formatRules.conditionType.full': '不為空時',
    'config.app.form.formatRules.conditionType.equal': '等於',
    'config.app.form.formatRules.conditionType.notEqual': '不等於',
    'config.app.form.formatRules.conditionType.greater': '大於',
    'config.app.form.formatRules.conditionType.less': '小於',
    'config.app.form.formatRules.conditionType.includes': '包含',
    'config.app.form.formatRules.conditionType.notIncludes': '不包含',
    'config.app.form.formatRules.conditionValue.label': '比較值',
    'config.app.form.formatRules.targetType.label': '應用對象',
    'config.app.form.formatRules.targetType.row': '整行',
    'config.app.form.formatRules.targetType.cell': '特定單元格',
    'config.app.form.formatRules.targetFieldCode.label': '目標單元格字段',
    'config.app.form.formatRules.targetFieldCode.fileIcon': '檔案圖示（第一列）',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon': '編輯/刪除圖示（最後一列）',
    'config.app.form.formatRules.backgroundColor.label': '背景色',
    'config.app.form.formatRules.fontColor.label': '字體顏色',
    'config.app.form.formatRules.conditionType.dateEqual': '日期等於',
    'config.app.form.formatRules.conditionType.dateNotEqual': '日期不等於',
    'config.app.form.formatRules.conditionType.dateBefore': '日期早於',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': '日期早於或等於',
    'config.app.form.formatRules.conditionType.dateAfter': '日期晚於',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': '日期晚於或等於',
    'config.app.form.formatRules.dateValueType.label': '日期指定方式',
    'config.app.form.formatRules.dateValueType.fixed': '指定日期',
    'config.app.form.formatRules.dateValueType.relative': '相對天數',
    'config.app.form.formatRules.dateValueType.preset': '預設',
    'config.app.form.formatRules.dateValue.label': '日期',
    'config.app.form.formatRules.dateRelativeValue.label': '值',
    'config.app.form.formatRules.dateRelativeUnit.label': '單位',
    'config.app.form.formatRules.dateRelativeUnit.day': '天',
    'config.app.form.formatRules.dateRelativeUnit.month': '月',
    'config.app.form.formatRules.dateRelativeUnit.year': '年',
    'config.app.form.formatRules.datePreset.label': '預設',
    'config.app.form.formatRules.datePreset.today': '今天',
    'config.app.form.formatRules.datePreset.yesterday': '昨天',
    'config.app.form.formatRules.datePreset.tomorrow': '明天',
    'config.app.form.formatRules.datePreset.lastWeek': '上週',
    'config.app.form.formatRules.datePreset.thisWeek': '本週',
    'config.app.form.formatRules.datePreset.nextWeek': '下週',
    'config.app.form.formatRules.datePreset.lastMonth': '上月',
    'config.app.form.formatRules.datePreset.thisMonth': '本月',
    'config.app.form.formatRules.datePreset.nextMonth': '下月',
    'config.app.form.formatRules.datePreset.lastYear': '去年',
    'config.app.form.formatRules.datePreset.thisYear': '今年',
    'config.app.form.formatRules.datePreset.nextYear': '明年',
    'config.app.form.formatRules.conditionType.selectIncludes': '包含以下任意一項',
    'config.app.form.formatRules.conditionType.selectNotIncludes': '不包含以下任何一項',
    'config.app.form.formatRules.selectValues.label': '選項',
    'config.app.form.pageTransition.title': '頁面跳轉設置',
    'config.app.form.isOpenInNewTab.label': '在新標籤頁中打開記錄詳細畫面',
    'config.app.form.recordCache.title': '快取設定',
    'config.app.form.recordCache.description':
      '將應用記錄、欄位定義和表單版面配置快取到瀏覽器(IndexedDB)中,下次訪問時立即顯示清單,並在背景自動同步到最新狀態。可減少API呼叫次數並提升顯示速度。',
    'config.app.form.isRecordCacheEnabled.label': '快取記錄以加快顯示速度',
    'desktop.recordCache.staleWarning': '顯示內容可能已過期。請重新載入以確認最新狀態。',
    'config.app.form.joinConditions.title': 'JOIN - 與其他應用的結合條件設置',
    'config.app.form.joinConditions.description':
      '可以基於特定鍵參考其他應用的記錄。啟用結合設置後，可以在「設置表格中顯示的字段」中添加結合應用的字段。在當前版本中，將參考每個記錄中鍵信息匹配的第一個記錄。',

    'config.app.form.createViewButton.label': '創建新列表',
    'config.app.toast.createView': '已創建列表',
    'config.app.toast.createViewFailed': '創建列表失敗',
    'config.app.form.importViewFieldsButton.label': '從kintone標準列表導入',
    'config.app.form.importViewFields.dialog.title': '選擇要導入字段信息的列表',

    'config.error.appInfoRetrievalFailedError': '獲取應用信息失敗',
    'config.error.root-not-found': `插件的HTML中不存在根元素。要渲染插件設置，需要一個id="settings"的元素。`,
    'config.app.sidebar.append-button.label': '新設置',
    'config.app.sidebar.label.heading': '設置',
    'config.app.sidebar.label.default': '未設置',
    'config.app.sidebar.toast.delete': '已刪除設置信息',
    'config.app.sidebar.toast.copy': '已複製設置信息',
    'config.app.sidebar.toast.paste': '已粘貼設置信息',
    'config.app.sidebar.toast.paste.failure': '設置信息格式不正確',
    'config.app.sidebar.toast.paste.error.validation': '設置信息格式不正確',

    'config.toast.save': '已保存設置',
    'config.toast.reset': '已重置設置',
    'config.toast.import': '已導入設置信息',
    'config.toast.export': '已導出插件設置信息',
    'config.error.import': '導入設置信息失敗，請檢查文件是否有誤',
    'config.error.export': '導出插件設置信息失敗。請聯繫插件開發者。',
    'config.error.migration.title': '配置加載錯誤',
    'config.error.migration.description':
      '加載已保存的插件配置時發生錯誤。設置可能已損壞，或者從舊版本的遷移可能失敗。',
    'config.error.migration.errorDetails': '錯誤詳情',
    'config.error.migration.recoverySteps': '要解決此問題，請執行以下步驟：',
    'config.error.migration.step1': '點擊"重置設置"按鈕將設置恢復為默認值',
    'config.error.migration.step2': '重新配置必要的設置',
    'config.error.migration.step3': '點擊"保存"按鈕保存設置',
    'config.error.migration.resetButton': '重置設置',
    'config.error.migration.resetSuccess': '設置已重置。請重新配置並保存。',
    'config.error.migration.resetFailed': '重置設置失敗。請重新加載頁面後重試。',

    'desktop.app.empty.title': '未找到符合條件的記錄。',
    'desktop.app.empty.description.1': '除了輸入的搜索條件外，還應用了列表的篩選條件。',
    'desktop.app.empty.description.2': '如果找不到您要查找的記錄，請檢查篩選條件。',
    'config.app.form.hiddenUntilSearched.title': '開啟列表時的顯示',
    'config.app.form.hiddenUntilSearched.description':
      '啟用此選項後，在搜尋框或附加搜尋表單中輸入值之前，列表中不會顯示記錄。在輸入搜尋條件之前，也無法使用CSV匯出和批次更新。如果為附加搜尋表單設定了預設值，則會顯示依預設值篩選的結果。此選項僅省略顯示，並不限制對記錄的存取。如需限制存取，請設定應用程式的存取權限。',
    'config.app.form.isHiddenUntilSearched.label': '在輸入搜尋條件之前不顯示記錄',
    'desktop.app.searchPrompt.title': '請輸入搜尋條件',
    'desktop.app.searchPrompt.description': '輸入搜尋條件後，將顯示符合條件的記錄。',
    'desktop.app.searchPrompt.loading': '正在準備搜尋結果…',
    'desktop.app.searchPrompt.reload': '無法取得搜尋所需的記錄。請重新載入頁面。',
    'desktop.app.editor.title': '編輯記錄',
    'desktop.app.editor.save': '保存',
    'desktop.app.editor.cancel': '取消',
    'desktop.app.discardConfirm.title': '放棄變更？',
    'desktop.app.discardConfirm.description': '未儲存的內容將會遺失。',
    'desktop.app.discardConfirm.continue': '繼續編輯',
    'desktop.app.discardConfirm.discard': '放棄並關閉',
    'desktop.app.inlineEditor.hint': 'Enter 儲存 / Esc 取消',
    'desktop.app.inlineEditor.hintSelect': '點擊外部儲存 / Esc 取消',
    'desktop.app.inlineEditor.saveFailed': '儲存失敗。請修改值後儲存，或按 Esc 取消。',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter 儲存 / Esc 取消',
    'desktop.app.toast.recordUpdated': '已更新記錄',
    'desktop.app.toast.recordUpdateFailed': '更新記錄失敗',
    'desktop.app.toast.csvExport': '已導出CSV',
    'desktop.app.toast.csvExportFailed': '導出CSV失敗',
    'desktop.app.toast.pluginConditionRetrievalError': '獲取插件設置信息失敗',
    'desktop.app.toast.recordNotFound': '由於不存在目標記錄，無法導出CSV。',
    'desktop.app.tooltip.csvExport': '根據當前搜索條件導出CSV文件',
    'desktop.app.tableDensity.label': '表格間距',
    'desktop.app.tableDensity.default': '標準版面',
    'desktop.app.tableDensity.compact': '緊湊版面',
    'desktop.error.domainCursorCreationLimitReachedError':
      '已達到當前域中光標創建數量的上限。請稍後再試。',
    'desktop.error.appInfoRetrievalFailedError': '獲取應用信息失敗',
    'desktop.error.unknownError': '發生錯誤。請稍後再試。',
    'desktop.error.view.title': '發生錯誤',
    'desktop.error.view.reload': '重新載入',
    'desktop.error.view.detailSummary': '顯示錯誤詳細資訊',
    'desktop.error.invalidFilterEntity.title': '清單的篩選條件中指定了不存在的使用者',
    'desktop.error.invalidFilterEntity.description':
      '由於此清單篩選條件中指定的使用者、群組或組織已被刪除，無法取得記錄。',
    'desktop.error.invalidFilterEntity.stepsTitle': '解決方法（需要應用程式的管理權限）',
    'desktop.error.invalidFilterEntity.steps.1':
      '開啟應用程式設定，從「清單」中開啟此清單的設定',
    'desktop.error.invalidFilterEntity.steps.2': '確認篩選條件中指定的使用者、群組和組織',
    'desktop.error.invalidFilterEntity.steps.3':
      '將已刪除的使用者、群組或組織從條件中移除，或變更為其他條件',
    'desktop.error.invalidFilterEntity.steps.4': '儲存設定並更新應用程式',
    'desktop.error.invalidFilterEntity.note':
      '在 kintone 標準清單中不會發生錯誤，因此不易察覺條件的問題，請多加留意。',

    'desktop.bulkUpdate.title': '批量更新記錄',
    'desktop.bulkUpdate.targetRecordsCount': '目標記錄數: {0}',
    'desktop.bulkUpdate.field': '要更新的字段',
    'desktop.bulkUpdate.value': '值',
    'desktop.bulkUpdate.valueHint': '所有目標記錄將被更新為此值',
    'desktop.bulkUpdate.clearValue': '清除值',
    'desktop.bulkUpdate.cancel': '取消',
    'desktop.bulkUpdate.button': '批量更新',
    'desktop.bulkUpdate.success': '已更新{0}條記錄',
    'desktop.bulkUpdate.partialFailureWarning':
      '部分記錄可能已更新。請重新載入清單以確認最新狀態。',
    'desktop.bulkUpdate.notReady': '在所有記錄載入完成之前無法執行批量更新。請等待目標記錄數確定。',
    'desktop.bulkUpdate.reloadRequired': '由於無法取得最新記錄，無法執行批量更新。請重新載入清單。',
    'desktop.bulkUpdate.confirmMessage': '將把 {0} 筆記錄的「{1}」更新為以下值。此操作無法復原。',
    'desktop.bulkUpdate.confirmClearMessage': '將清空 {0} 筆記錄的「{1}」。此操作無法復原。',
    'desktop.bulkUpdate.confirmButton': '更新 {0} 筆記錄',
    'desktop.bulkUpdate.back': '返回',
    'desktop.bulkUpdate.next': '確認內容',

    'common.auth.serverError': '發生伺服器錯誤。請聯繫管理員。',
    'common.auth.licenseExpired': '授權已過期。',
    'common.auth.licenseInvalid': '授權無效',
    'common.config.plusOnly': '此功能僅在 Smart View Plus 插件中可用',
    'common.config.freeEdition.singleInputOnly': '免費版僅可設定 1 個篩選表單',
    'common.config.freeEdition.singleRuleOnly': '免費版僅可設定 1 條格式規則',
    'common.config.freeEdition.singleMinigraphOnly': '免費版僅可為 1 個欄位啟用迷你圖表',
    'config.app.form.view-id.error.title': '無法獲取列表。請檢查 kintone 的設定。',
    'config.app.form.view-fields.minigraph.title': '迷你圖',
    'config.app.form.view-fields.minigraph.description': '將子表顯示為簡單的圖表而不是表格。',
    'config.app.form.view-fields.minigraph.label': '顯示迷你圖',
    'config.app.form.view-fields.minigraph.graphType.label': '圖表類型',
    'config.app.form.view-fields.minigraph.valueField.label': '用作值的字段',
    'config.app.form.view-fields.minigraph.labelField.label': '用作標籤的字段',
    'config.app.form.view-fields.minigraph.graphType.bar': '柱狀圖',
    'config.app.form.view-fields.minigraph.graphType.stackedBar': '堆疊柱狀圖（水平）',
    'config.app.form.view-fields.minigraph.graphType.pie': '餅圖',
    'config.app.form.bulkUpdate.title': '批量更新設置',
    'config.app.form.isBulkUpdateEnabled.description':
      '您可以對過濾後的記錄進行批量更新。只有對記錄具有編輯權限的用戶才能對其進行更新。',
    'config.app.form.isBulkUpdateEnabled.label': '啟用批量更新功能',
    'config.app.form.isBulkUpdaterControlEnabled.title': '批量更新功能限制',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      '除了應用標準權限設置外，您還可以設置插件獨有的批量更新權限。如果啟用此設置，指定用戶以外的用戶將無法使用該功能。',
    'config.app.form.isBulkUpdaterControlEnabled.label': '限制可以批量更新的用戶',
    'config.app.form.bulkUpdaters.title': '可以批量更新的用戶',
    'config.app.form.bulkUpdaters.description':
      '設置可以批量更新的用戶。只有指定的用戶、群組和組織才能使用插件的批量更新功能。',
    'config.app.form.extractedInputs.type.multiSelect': '多選',
    'config.app.form.isViewFieldsControlEnabled.title': '在螢幕上控制顯示字段',
    'config.error.appViewsRetrievalFailedError': '獲取應用視圖信息失敗',
    'desktop.app.editor.lookup.success': '已從參考源獲取數據',
    'desktop.app.toast.partialRecordUpdated': '記錄已更新，但 {0} 條記錄無法更新（{1}）',
    'desktop.app.toast.recordUpdateFailedWithMessage': '記錄更新失敗（{0}）',
    'desktop.app.toast.recordDeleted': '記錄已刪除',
    'desktop.app.toast.recordDeleteFailed': '刪除記錄失敗',
  },
  'pt-BR': {
    'common.close': 'Fechar',
    'common.autocomplete.options.appName': 'App: {0}',
    'common.autocomplete.options.fieldCode': 'Código: {0}',

    'common.loading.retry': 'Tentando novamente',
    'common.error.occurred': 'Ocorreu um erro',
    'common.error.hints': 'Dicas para resolução de erros',
    'common.error.retry.title': 'Tentar novamente o processo',
    'common.error.retry.description':
      'Clique no botão "Tentar novamente" abaixo para executar o processo novamente.',
    'common.error.retry.button': 'Tentar novamente',
    'common.error.latestVersion.title': 'Instalar a versão mais recente do plugin',
    'common.error.latestVersion.description1':
      'Instalar a versão mais recente do plugin pode resolver o problema.',
    'common.error.latestVersion.description2':
      'Baixe a versão mais recente do link abaixo e reinstale.',
    'common.error.latestVersion.button': 'Baixar Versão Mais Recente',
    'common.error.updateSettings.title': 'Atualizar configurações do plugin',
    'common.error.updateSettings.description':
      'As configurações salvas do plugin podem estar desatualizadas. Atualize as configurações do plugin seguindo estas etapas.',
    'common.error.updateSettings.steps.1': 'Abrir a tela de configurações do plugin',
    'common.error.updateSettings.steps.2': 'Clicar no botão "Salvar" sem alterar as configurações',
    'common.error.updateSettings.steps.3': 'Atualizar o app',
    'common.error.updateSettings.steps.4': 'Verificar se a operação melhorou',
    'common.error.updateSettings.steps.5':
      '-- Se a operação não melhorou, siga estas etapas adicionais --',
    'common.error.updateSettings.steps.6':
      'Abrir novamente a tela de configurações do plugin e clicar no botão de reset no canto inferior direito',
    'common.error.updateSettings.steps.7':
      'Fazer as configurações necessárias e clicar no botão "Salvar"',
    'common.error.updateSettings.steps.8': 'Atualizar o app',
    'common.error.updateSettings.steps.9': 'Verificar se a operação melhorou',
    'common.error.inquiry.title': 'Contato',
    'common.error.inquiry.description':
      'Se o problema persistir após tentar todas as opções acima, entre em contato com o desenvolvedor com os detalhes do erro abaixo.',
    'common.error.inquiry.button': 'Entrar em contato',
    'common.error.pluginId': 'ID do Plugin',
    'common.error.pluginName': 'Nome do Plugin',
    'common.error.version': 'Versão',
    'common.error.errorMessage': 'Mensagem de Erro',
    'common.error.unknownError': 'Erro Desconhecido',
    'common.error.errorStack': 'Stack de Erro',
    'common.error.errorDetails': 'Detalhes do Erro',

    'common.config.resetButton.tooltip': 'Redefinir configurações do plugin',
    'common.config.resetDialog.title': 'Redefinir Configurações',
    'common.config.resetDialog.message':
      'Isso redefinirá as configurações do plugin para o estado inicial. Tem certeza?',
    'common.config.resetDialog.execute': 'Executar',
    'common.config.resetDialog.cancel': 'Cancelar',
    'common.config.resetSuccess': 'Configurações redefinidas com sucesso',

    'common.userType.user': 'Usuário',
    'common.userType.group': 'Grupo',
    'common.userType.organization': 'Organização',
    'common.userType.userName': 'Nome de Usuário',
    'common.userType.groupName': 'Nome do Grupo',
    'common.userType.organizationName': 'Nome da Organização',

    'common.tooltip.recordDetail': 'Detalhes do Registro',
    'common.tooltip.recordEdit': 'Editar Registro',
    'common.tooltip.recordDelete': 'Excluir Registro',
    'common.tooltip.lookupCopyField':
      'Este campo não pode ser editado porque está configurado como destino de cópia de campo de lookup',
    'common.tooltip.noEditPermission': 'Sem permissão de edição',

    'common.cache.inProgress':
      'Cache em progresso. Ainda podem existir registros que correspondem aos critérios.',
    'common.rows': '{0} linhas',
    'common.reload': 'Recarregar',

    'config.app.root.loading': 'Aguardando a renderização da tela',
    'config.app.config.loading': 'Obtendo informações de configuração',
    'config.app.form.tabs.basic': 'Básico',
    'config.app.form.tabs.appearance': 'Exibição e aparência',
    'config.app.form.tabs.operations': 'Operações de dados',
    'config.app.form.tabs.search': 'Pesquisa',
    'config.app.form.tabs.advanced': 'Avançado',
    'config.app.form.view-id.title': 'Configurações da lista para exibir a tabela',
    'config.app.form.view-id.description.1':
      'Por favor, selecione a lista para implementar a função de pesquisa. Apenas listas com formato de exibição "Personalizado" podem ser selecionadas. Privilégios de administrador do sistema são necessários para alterar esta configuração.',
    'config.app.form.view-id.label': 'Nome da lista',
    'config.app.form.view-id.error.title':
      'Falha ao obter a lista. Por favor, verifique as configurações do kintone.',
    'config.app.form.view-fields.title': 'Configurações de campos exibidos na tabela',
    'config.app.form.view-fields.description.1':
      'Configure os campos a serem exibidos na lista. Apenas os campos selecionados nesta configuração serão alvo dos valores de pesquisa inseridos no formulário de pesquisa.',
    'config.app.form.view-fields.description.2':
      'Se você especificar uma largura de exibição menor que a largura dos caracteres do cabeçalho, a exibição pode ser cortada. Se você definir a largura de exibição como 0, a largura será ajustada automaticamente para o conteúdo.',
    'config.app.form.view-fields.fieldCode.label': 'Campo alvo',
    'config.app.form.view-fields.width.label': 'Largura de exibição',
    'config.app.form.view-fields.tooltip.showDetail':
      'Abrir configurações detalhadas para este campo',
    'config.app.form.view-fields.tooltip.addField': 'Adicionar campo de exibição',
    'config.app.form.view-fields.tooltip.deleteField': 'Excluir este campo de exibição',
    'config.app.form.view-fields.detailSetting.title': 'Configurações detalhadas de {0}',
    'config.app.form.view-fields.isEditable.title': 'Exibição na tela de edição',
    'config.app.form.view-fields.isEditable.description':
      'Se o interruptor estiver desligado, não será exibido na tela de edição.',
    'config.app.form.view-fields.isEditable.label': 'Exibir na tela de edição',
    'config.app.form.view-fields.displayName.title': 'Nome de exibição',
    'config.app.form.view-fields.displayName.description':
      'Se um valor for definido, este valor será exibido em vez do nome do campo padrão.',
    'config.app.form.view-fields.displayName.label': 'Nome de exibição',
    'config.app.form.view-fields.nowrap.title': 'Configurações de quebra de linha',
    'config.app.form.view-fields.nowrap.description':
      'Só é efetivo se a largura do campo estiver definida. Se o interruptor estiver desligado, o texto que não couber na largura padrão será quebrado. Se o interruptor estiver ligado, o texto não será quebrado e uma barra de rolagem será exibida se não couber na largura padrão.',
    'config.app.form.view-fields.nowrap.label': 'Não quebrar texto na célula',
    'config.app.form.view-fields.maxHeight.title': 'Limite de altura da célula',
    'config.app.form.view-fields.maxHeight.description':
      'Defina a altura máxima da célula. Se um valor for definido, a altura da célula permanece fixa mesmo para valores de campo multilinha e uma barra de rolagem vertical é exibida. Se deixado em branco, a altura da célula se expande automaticamente.',
    'config.app.form.view-fields.maxHeight.label': 'Altura máxima (pixels)',
    'config.app.form.view-type.title': 'Configurações do tipo de exibição',
    'config.app.form.view-type.description.1':
      'Configure como os registros serão exibidos. Se você selecionar o tipo de cartão, o primeiro campo de anexo entre os campos exibidos será referenciado para imagem.',
    'config.app.form.view-type.label': 'Tipo de exibição',
    'config.app.form.view-type.table': 'Formato de tabela',
    'config.app.form.view-type.card': 'Formato de cartão',
    'config.app.form.isViewTypeControlEnabled.description':
      'Se esta configuração estiver habilitada, um formulário será exibido permitindo alterar o tipo de exibição da lista.',
    'config.app.form.isViewTypeControlEnabled.label': 'Permitir alterar tipo de exibição da lista',
    'config.app.form.table-density.title': 'Configurações de espaçamento da tabela',
    'config.app.form.table-density.description.1':
      'Defina o espaçamento da tabela. Padrão mantém o espaçamento atual, enquanto Compacto reduz o espaçamento e mostra divisores de linha.',
    'config.app.form.table-density.label': 'Espaçamento da tabela',
    'config.app.form.table-density.default': 'Padrão',
    'config.app.form.table-density.compact': 'Compacto',
    'config.app.form.isTableDensityControlShown.description':
      'Se esta configuração estiver habilitada, um botão para alterar o espaçamento da tabela será exibido na lista.',
    'config.app.form.isTableDensityControlShown.label':
      'Permitir alterar espaçamento da tabela pela lista',
    'config.app.form.paginationChunk.label': 'Número de registros exibidos por página',
    'config.app.form.isPaginationChunkControlShown.description':
      'Se esta configuração estiver habilitada, um formulário será exibido permitindo alterar o número de registros exibidos por página.',
    'config.app.form.isPaginationChunkControlShown.label':
      'Permitir alterar número de registros exibidos da lista',
    'config.app.form.pagination.title': 'Configurações de paginação',
    'config.app.form.pagination.description.1':
      'Você pode alterar o número de registros exibidos por página. Em ambientes de baixa especificação, reduzir o número de registros exibidos pode melhorar o desempenho.',
    'config.app.form.sortCriteria.title': 'Configurações de critérios de ordenação da lista',
    'config.app.form.isViewSortConditionEnabled.description':
      'Configure se os critérios de ordenação definidos na lista alvo também se aplicam à lista do plugin. Se esta configuração estiver desabilitada, a lista do plugin sempre exibirá os registros mais recentes primeiro.',
    'config.app.form.isViewSortConditionEnabled.label': 'Habilitar critérios de ordenação da lista',
    'config.app.form.isSortable.title': 'Configurações de ordenação de itens',
    'config.app.form.isSortable.description':
      'Se esta configuração estiver habilitada, você pode ordenar registros em ordem crescente ou decrescente clicando no cabeçalho da lista. Alguns tipos de campo podem não ser ordenáveis.',
    'config.app.form.isSortable.label': 'Habilitar ordenação de itens',
    'config.app.form.csvExport.title': 'Configurações de exportação CSV',
    'config.app.form.csvExport.description':
      'Se esta configuração estiver habilitada, um botão de exportação CSV será exibido na lista. A lista exportada será filtrada pelos valores inseridos no formulário de pesquisa. Note que não é compatível com a função de exportação CSV padrão do kintone.',
    'config.app.form.isCsvExportEnabled.label': 'Habilitar função de exportação CSV',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'Restrições de download de CSV',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      'Além das configurações de permissão padrão do app, você pode definir permissões de download CSV exclusivas do plugin. Se esta configuração estiver habilitada, usuários não especificados não poderão usar a função de download CSV do plugin.',
    'config.app.form.isCsvDownloaderControlEnabled.label':
      'Restringir usuários que podem baixar CSV',
    'config.app.form.csvDownloaders.title': 'Usuários que podem baixar CSV',
    'config.app.form.csvDownloaders.description':
      'Defina os usuários que podem baixar CSV. Apenas os usuários, grupos e organizações especificados podem usar a função de download CSV.',
    'config.app.form.editFeatures.title': 'Configurações de recursos de edição',
    'config.app.form.isEditable.description':
      'Exceto alguns campos, você pode editar cada campo do registro da lista. Apenas usuários com permissões de edição para o registro podem editar.',
    'config.app.form.isEditable.label': 'Habilitar edição na lista',
    'config.app.form.isInlineCellEditingEnabled.description':
      'Clicar duas vezes em uma célula permite editar apenas aquele campo de forma inline. Esta configuração só funciona quando "Habilitar edição na lista" está ativo.',
    'config.app.form.isInlineCellEditingEnabled.label':
      'Habilitar edição inline ao clicar duas vezes em uma célula',
    'config.app.form.isEditorControlEnabled.title': 'Restrições de recursos de edição',
    'config.app.form.isEditorControlEnabled.description':
      'Além das configurações de permissão padrão do app, você pode definir permissões de edição exclusivas do plugin. Se esta configuração estiver habilitada, usuários não especificados não poderão usar os recursos de edição do plugin. Não afeta a edição na tela de detalhes padrão do kintone.',
    'config.app.form.isEditorControlEnabled.label': 'Restringir usuários que podem editar',
    'config.app.form.editors.title': 'Usuários que podem editar',
    'config.app.form.editors.description':
      'Configure os usuários que podem editar. Apenas os usuários, grupos e organizações especificados podem usar os recursos de edição do plugin. Não afeta a função de edição de registros padrão do kintone.',
    'config.form.user.type.user': 'Usuário',
    'config.form.user.type.group': 'Grupo',
    'config.form.user.type.organization': 'Organização',
    'config.form.user.label.user': 'Nome do Usuário',
    'config.form.user.label.group': 'Nome do Grupo',
    'config.form.user.label.organization': 'Nome da Organização',
    'config.form.permission.scope': 'Escopo de Permissão',
    'config.app.form.deleteFeatures.title': 'Configurações de recursos de exclusão',
    'config.app.form.isDeletable.description':
      'Você pode excluir registros da lista. Apenas usuários com permissões de exclusão para o registro podem excluir.',
    'config.app.form.isDeletable.label': 'Habilitar exclusão na lista',
    'config.app.form.isDeleterControlEnabled.title': 'Restrições de recursos de exclusão',
    'config.app.form.isDeleterControlEnabled.description':
      'Além das configurações de permissão padrão do app, você pode definir permissões de exclusão exclusivas do plugin. Se esta configuração estiver habilitada, usuários não especificados não poderão usar os recursos de exclusão do plugin. Não afeta a função de exclusão padrão do kintone.',
    'config.app.form.isDeleterControlEnabled.label': 'Restringir usuários que podem excluir',
    'config.app.form.deleters.title': 'Usuários que podem excluir',
    'config.app.form.deleters.description':
      'Configure os usuários que podem excluir. Apenas os usuários, grupos e organizações especificados podem usar os recursos de exclusão do plugin. Não afeta a função de exclusão de registros padrão do kintone.',
    'config.app.form.extractedInputs.title': 'Formulário de pesquisa adicional',
    'config.app.form.extractedInputs.description':
      'Além do formulário de pesquisa padrão do plugin que visa todos os campos, você pode adicionar formulários de pesquisa que visam apenas campos específicos. Os formulários de pesquisa adicionados podem ser usados em conjunto com o formulário de pesquisa que visa todos os campos.',
    'config.app.form.extractedInputs.type.label': 'Tipo de pesquisa',
    'config.app.form.extractedInputs.type.text': 'Texto',
    'config.app.form.extractedInputs.type.dropdown': 'Dropdown',
    'config.app.form.extractedInputs.type.date': 'Data',
    'config.app.form.extractedInputs.type.month': 'Mês',
    'config.app.form.extractedInputs.type.year': 'Ano',
    'config.app.form.extractedInputs.fieldCode.label': 'Campo alvo',
    'config.app.form.extractedInputs.tooltip.addField': 'Adicionar campo de exibição',
    'config.app.form.extractedInputs.tooltip.deleteField': 'Excluir este campo de exibição',
    'config.app.form.advancedSettings.title': 'Opções avançadas',
    'config.app.form.fuzzySearch.title': 'Configurações de pesquisa difusa',
    'config.app.form.isCaseSensitive.label': 'Distinguir entre maiúsculas e minúsculas ao filtrar',
    'config.app.form.isKatakanaSensitive.label': 'Distinguir entre Katakana e Hiragana ao filtrar',
    'config.app.form.isHankakuKatakanaSensitive.label':
      'Distinguir entre Katakana de meia largura e largura completa ao filtrar',
    'config.app.form.isZenkakuEisujiSensitive.label':
      'Distinguir entre caracteres alfanuméricos de largura completa e meia largura ao filtrar',
    'config.app.form.isHebonSensitive.label':
      'Distinguir entre alfabeto (romaji) e kana ao filtrar',
    'config.app.form.searchSettings.title': 'Configurações de pesquisa',
    'config.app.form.isAllFieldsSearchEnabled.label': 'Pesquisar em todos os campos',
    'config.app.form.isAllFieldsSearchEnabled.description':
      'Quando ativado, os campos não configurados como campos de exibição também serão incluídos na pesquisa. Para apps com muitos campos, isso pode reduzir o desempenho.',
    'config.app.form.isViewFieldsControlEnabled.label':
      'Permitir adicionar/remover campos de exibição na tela',
    'config.app.form.isViewFieldsControlEnabled.description':
      'Quando ativado, um botão "Configurações de campos" será exibido na tela de lista, permitindo aos usuários alterar dinamicamente quais campos são exibidos. Ativar esta opção irá buscar todos os campos.',
    'config.app.form.frozenFieldCount.title': 'Colunas fixas',
    'config.app.form.frozenFieldCount.description':
      'Fixa o número especificado de colunas de campo a partir da esquerda. As colunas fixas permanecem visíveis durante a rolagem horizontal.',
    'config.app.form.frozenFieldCount.label': 'Número de colunas fixas',
    'config.app.form.frozenFieldCount.none': 'Nenhuma',
    'config.app.form.formatRules.title': 'Formatação condicional',
    'config.app.form.formatRules.description':
      'Defina regras para alterar a cor de fundo ou a cor da fonte de linhas ou células com base nos valores dos campos. Quando várias regras se aplicam ao mesmo alvo, as regras posteriores têm prioridade.',
    'config.app.form.formatRules.fieldCode.label': 'Campo a avaliar',
    'config.app.form.formatRules.conditionType.label': 'Condição',
    'config.app.form.formatRules.conditionType.always': 'Sempre',
    'config.app.form.formatRules.conditionType.empty': 'Está vazio',
    'config.app.form.formatRules.conditionType.full': 'Não está vazio',
    'config.app.form.formatRules.conditionType.equal': 'É igual a',
    'config.app.form.formatRules.conditionType.notEqual': 'Não é igual a',
    'config.app.form.formatRules.conditionType.greater': 'É maior que',
    'config.app.form.formatRules.conditionType.less': 'É menor que',
    'config.app.form.formatRules.conditionType.includes': 'Contém',
    'config.app.form.formatRules.conditionType.notIncludes': 'Não contém',
    'config.app.form.formatRules.conditionValue.label': 'Valor',
    'config.app.form.formatRules.targetType.label': 'Aplicar a',
    'config.app.form.formatRules.targetType.row': 'Linha inteira',
    'config.app.form.formatRules.targetType.cell': 'Célula específica',
    'config.app.form.formatRules.targetFieldCode.label': 'Campo da célula alvo',
    'config.app.form.formatRules.targetFieldCode.fileIcon': 'Ícone de arquivo (primeira coluna)',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon':
      'Ícone de editar/excluir (última coluna)',
    'config.app.form.formatRules.backgroundColor.label': 'Fundo',
    'config.app.form.formatRules.fontColor.label': 'Cor da fonte',
    'config.app.form.formatRules.conditionType.dateEqual': 'A data é igual a',
    'config.app.form.formatRules.conditionType.dateNotEqual': 'A data não é igual a',
    'config.app.form.formatRules.conditionType.dateBefore': 'A data é anterior a',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': 'A data é anterior ou igual a',
    'config.app.form.formatRules.conditionType.dateAfter': 'A data é posterior a',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': 'A data é posterior ou igual a',
    'config.app.form.formatRules.dateValueType.label': 'Tipo de data',
    'config.app.form.formatRules.dateValueType.fixed': 'Data específica',
    'config.app.form.formatRules.dateValueType.relative': 'Dias relativos',
    'config.app.form.formatRules.dateValueType.preset': 'Predefinido',
    'config.app.form.formatRules.dateValue.label': 'Data',
    'config.app.form.formatRules.dateRelativeValue.label': 'Valor',
    'config.app.form.formatRules.dateRelativeUnit.label': 'Unidade',
    'config.app.form.formatRules.dateRelativeUnit.day': 'Dia(s)',
    'config.app.form.formatRules.dateRelativeUnit.month': 'Mês(es)',
    'config.app.form.formatRules.dateRelativeUnit.year': 'Ano(s)',
    'config.app.form.formatRules.datePreset.label': 'Predefinido',
    'config.app.form.formatRules.datePreset.today': 'Hoje',
    'config.app.form.formatRules.datePreset.yesterday': 'Ontem',
    'config.app.form.formatRules.datePreset.tomorrow': 'Amanhã',
    'config.app.form.formatRules.datePreset.lastWeek': 'Semana passada',
    'config.app.form.formatRules.datePreset.thisWeek': 'Esta semana',
    'config.app.form.formatRules.datePreset.nextWeek': 'Próxima semana',
    'config.app.form.formatRules.datePreset.lastMonth': 'Mês passado',
    'config.app.form.formatRules.datePreset.thisMonth': 'Este mês',
    'config.app.form.formatRules.datePreset.nextMonth': 'Próximo mês',
    'config.app.form.formatRules.datePreset.lastYear': 'Ano passado',
    'config.app.form.formatRules.datePreset.thisYear': 'Este ano',
    'config.app.form.formatRules.datePreset.nextYear': 'Próximo ano',
    'config.app.form.formatRules.conditionType.selectIncludes': 'Contém algum de',
    'config.app.form.formatRules.conditionType.selectNotIncludes': 'Não contém nenhum de',
    'config.app.form.formatRules.selectValues.label': 'Opções',
    'config.app.form.pageTransition.title': 'Configurações de transição de página',
    'config.app.form.isOpenInNewTab.label': 'Abrir tela de detalhes do registro em nova aba',
    'config.app.form.recordCache.title': 'Configurações de cache',
    'config.app.form.recordCache.description':
      'Armazena em cache os registros, as definições de campos e o layout do formulário do aplicativo no navegador (IndexedDB) para que a lista apareça instantaneamente na próxima visita, sincronizando automaticamente com o estado mais recente em segundo plano. Reduz chamadas de API e melhora a velocidade de exibição.',
    'config.app.form.isRecordCacheEnabled.label':
      'Armazenar registros em cache para acelerar a exibição',
    'desktop.recordCache.staleWarning':
      'O conteúdo exibido pode estar desatualizado. Recarregue para verificar o estado mais recente.',
    'config.app.form.joinConditions.title':
      'JOIN - Referenciar e atualizar registros de outros apps',
    'config.app.form.joinConditions.description':
      'Você pode referenciar e atualizar registros de outros apps com base em chaves específicas. Ao adicionar uma configuração de junção, você pode adicionar campos do app unido nas "Configurações de campos exibidos na tabela". Na versão atual, o primeiro registro que corresponde às informações da chave para cada registro é referenciado.',

    'config.app.form.createViewButton.label': 'Criar nova lista',
    'config.app.toast.createView': 'Lista criada',
    'config.app.toast.createViewFailed': 'Falha ao criar lista',
    'config.app.form.importViewFieldsButton.label': 'Importar da lista padrão do kintone',
    'config.app.form.importViewFields.dialog.title':
      'Selecione a lista para importar informações de campo',

    'config.error.appInfoRetrievalFailedError': 'Falha ao obter informações do app',
    'config.error.appViewsRetrievalFailedError': 'Falha ao obter informações das listas do app',
    'config.error.root-not-found': `O HTML do plugin não contém um elemento raiz. Um elemento com id="settings" é necessário para renderizar as configurações do plugin.`,
    'config.app.sidebar.append-button.label': 'Nova configuração',
    'config.app.sidebar.label.heading': 'Configurações',
    'config.app.sidebar.label.default': 'Não configurado',
    'config.app.sidebar.toast.delete': 'Informações de configuração excluídas',
    'config.app.sidebar.toast.copy': 'Informações de configuração copiadas',
    'config.app.sidebar.toast.paste': 'Informações de configuração coladas',
    'config.app.sidebar.toast.paste.failure':
      'O formato das informações de configuração está incorreto',
    'config.app.sidebar.toast.paste.error.validation':
      'O formato das informações de configuração está incorreto',

    'config.toast.save': 'Configurações salvas',
    'config.toast.reset': 'Configurações redefinidas',
    'config.toast.import': 'Informações de configuração importadas',
    'config.toast.export': 'Informações de configuração do plugin exportadas',
    'config.error.import':
      'Falha ao importar informações de configuração, verifique se o arquivo está correto',
    'config.error.export':
      'Falha ao exportar informações de configuração do plugin. Entre em contato com o desenvolvedor do plugin.',

    'desktop.app.empty.title': 'Nenhum registro correspondente aos critérios foi encontrado.',
    'desktop.app.empty.description.1':
      'Além das condições de pesquisa inseridas, as condições de filtragem da lista também são aplicadas.',
    'desktop.app.empty.description.2':
      'Se você não conseguir encontrar o registro que procura, verifique as condições de filtragem.',
    'config.app.form.hiddenUntilSearched.title': 'Exibição ao abrir a visualização',
    'config.app.form.hiddenUntilSearched.description':
      'Quando habilitado, nenhum registro é exibido na visualização até que um valor seja inserido na caixa de pesquisa ou em um formulário de pesquisa adicional. A exportação CSV e a atualização em massa também ficam indisponíveis até que critérios de pesquisa sejam inseridos. Se valores padrão estiverem definidos nos formulários de pesquisa adicionais, os resultados filtrados por esses valores serão exibidos. Esta opção apenas omite a exibição e não restringe o acesso aos registros. Para restringir o acesso, configure as permissões do aplicativo.',
    'config.app.form.isHiddenUntilSearched.label':
      'Não exibir registros até que critérios de pesquisa sejam inseridos',
    'desktop.app.searchPrompt.title': 'Insira os critérios de pesquisa',
    'desktop.app.searchPrompt.description':
      'Os registros que correspondem aos critérios de pesquisa aparecerão aqui.',
    'desktop.app.searchPrompt.loading': 'Preparando os resultados da pesquisa…',
    'desktop.app.searchPrompt.reload':
      'Não foi possível carregar os registros necessários para a pesquisa. Recarregue a página.',
    'desktop.app.editor.title': 'Editar registro',
    'desktop.app.editor.save': 'Salvar',
    'desktop.app.editor.cancel': 'Cancelar',
    'desktop.app.discardConfirm.title': 'Descartar as alterações?',
    'desktop.app.discardConfirm.description': 'As alterações não salvas serão perdidas.',
    'desktop.app.discardConfirm.continue': 'Continuar editando',
    'desktop.app.discardConfirm.discard': 'Descartar e fechar',
    'desktop.app.inlineEditor.hint': 'Enter para salvar / Esc para cancelar',
    'desktop.app.inlineEditor.hintSelect': 'Clique fora para salvar / Esc para cancelar',
    'desktop.app.inlineEditor.saveFailed':
      'Não foi possível salvar. Corrija o valor e salve, ou pressione Esc para cancelar.',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter para salvar / Esc para cancelar',
    'desktop.app.editor.lookup.success': 'Dados foram obtidos da fonte de referência',
    'desktop.app.toast.recordUpdated': 'Registro atualizado',
    'desktop.app.toast.partialRecordUpdated':
      'Registro atualizado, mas {0} registros não puderam ser atualizados ({1})',
    'desktop.app.toast.recordUpdateFailed': 'Falha ao atualizar registro',
    'desktop.app.toast.recordUpdateFailedWithMessage': 'Falha ao atualizar registro ({0})',
    'desktop.app.toast.recordDeleted': 'Registro excluído',
    'desktop.app.toast.recordDeleteFailed': 'Falha ao excluir registro',
    'desktop.app.toast.csvExport': 'CSV exportado',
    'desktop.app.toast.csvExportFailed': 'Falha ao exportar CSV',
    'desktop.app.toast.pluginConditionRetrievalError':
      'Falha ao obter informações de configuração do plugin',
    'desktop.app.toast.recordNotFound':
      'CSV não pôde ser exportado porque o registro alvo não existe.',
    'desktop.app.tooltip.csvExport': 'Exportar arquivo CSV com condições de pesquisa atuais',
    'desktop.app.tableDensity.label': 'Espaçamento da tabela',
    'desktop.app.tableDensity.default': 'Layout padrão',
    'desktop.app.tableDensity.compact': 'Layout compacto',
    'desktop.error.domainCursorCreationLimitReachedError':
      'O limite de criação de cursores no domínio que você está usando foi atingido. Tente novamente após algum tempo.',
    'desktop.error.appInfoRetrievalFailedError': 'Falha ao obter informações do app',
    'desktop.error.unknownError': 'Ocorreu um erro. Tente novamente após algum tempo.',
    'desktop.error.view.title': 'Ocorreu um erro',
    'desktop.error.view.reload': 'Recarregar',
    'desktop.error.view.detailSummary': 'Exibir detalhes do erro',
    'desktop.error.invalidFilterEntity.title':
      'A condição de filtro da lista faz referência a um usuário que não existe mais',
    'desktop.error.invalidFilterEntity.description':
      'Não foi possível obter os registros porque um usuário, grupo ou organização especificado na condição de filtro desta lista foi excluído.',
    'desktop.error.invalidFilterEntity.stepsTitle':
      'Como resolver (é necessária permissão de administrador do app)',
    'desktop.error.invalidFilterEntity.steps.1':
      'Abra as configurações do app e abra esta lista nas configurações de "Listas"',
    'desktop.error.invalidFilterEntity.steps.2':
      'Verifique os usuários, grupos e organizações especificados na condição de filtro',
    'desktop.error.invalidFilterEntity.steps.3':
      'Remova da condição o usuário, grupo ou organização excluído, ou altere a condição',
    'desktop.error.invalidFilterEntity.steps.4': 'Salve as configurações e atualize o app',
    'desktop.error.invalidFilterEntity.note':
      'As listas padrão do kintone não apresentam erro nesse caso, portanto a condição inválida pode passar despercebida.',

    'desktop.bulkUpdate.title': 'Atualização em massa de registros',
    'desktop.bulkUpdate.targetRecordsCount': 'Registros alvo: {0}',
    'desktop.bulkUpdate.field': 'Campo a atualizar',
    'desktop.bulkUpdate.value': 'Valor',
    'desktop.bulkUpdate.valueHint': 'Todos os registros alvo serão atualizados para este valor',
    'desktop.bulkUpdate.clearValue': 'Limpar valor',
    'desktop.bulkUpdate.cancel': 'Cancelar',
    'desktop.bulkUpdate.button': 'Atualização em massa',
    'desktop.bulkUpdate.success': '{0} registro(s) atualizado(s)',
    'desktop.bulkUpdate.partialFailureWarning':
      'Alguns registros podem já ter sido atualizados. Recarregue a lista para verificar o estado mais recente.',
    'desktop.bulkUpdate.notReady':
      'A atualização em massa não está disponível até que todos os registros sejam carregados. Aguarde até que o número de registros alvo seja definido.',
    'desktop.bulkUpdate.reloadRequired':
      'A atualização em massa não está disponível porque não foi possível carregar os registros mais recentes. Recarregue a lista.',
    'desktop.bulkUpdate.confirmMessage':
      'O campo "{1}" de {0} registro(s) será atualizado para o valor a seguir. Esta ação não pode ser desfeita.',
    'desktop.bulkUpdate.confirmClearMessage':
      'O campo "{1}" de {0} registro(s) será esvaziado. Esta ação não pode ser desfeita.',
    'desktop.bulkUpdate.confirmButton': 'Atualizar {0} registro(s)',
    'desktop.bulkUpdate.back': 'Voltar',
    'desktop.bulkUpdate.next': 'Revisar',

    'common.auth.serverError': 'Ocorreu um erro do servidor. Entre em contato com o administrador.',
    'common.auth.licenseExpired': 'A licença expirou.',
    'common.auth.licenseInvalid': 'A licença é inválida',
    'common.config.plusOnly': 'Este recurso está disponível apenas no plugin Smart View Plus',
    'common.config.freeEdition.singleInputOnly':
      'Na versão gratuita, apenas um formulário de filtro pode ser configurado',
    'common.config.freeEdition.singleRuleOnly':
      'Na versão gratuita, apenas uma regra de formatação pode ser configurada',
    'common.config.freeEdition.singleMinigraphOnly':
      'Na versão gratuita, minigráficos podem ser habilitados em apenas um campo',
    'common.tooltip.add': 'Adicionar',
    'common.tooltip.delete': 'Excluir',
    'config.app.form.view-fields.minigraph.title': 'Minigráfico',
    'config.app.form.view-fields.minigraph.description':
      'Exiba a subtabela como um gráfico simples em vez de uma tabela.',
    'config.app.form.view-fields.minigraph.label': 'Exibir minigráfico',
    'config.app.form.view-fields.minigraph.graphType.label': 'Tipo de gráfico',
    'config.app.form.view-fields.minigraph.valueField.label': 'Campo a usar como valor',
    'config.app.form.view-fields.minigraph.labelField.label': 'Campo a usar como rótulo',
    'config.app.form.view-fields.minigraph.graphType.bar': 'Gráfico de barras',
    'config.app.form.view-fields.minigraph.graphType.stackedBar':
      'Gráfico de barras empilhadas (horizontal)',
    'config.app.form.view-fields.minigraph.graphType.pie': 'Gráfico de pizza',
    'config.app.form.bulkUpdate.title': 'Configurações de atualização em massa',
    'config.app.form.isBulkUpdateEnabled.description':
      'Você pode atualizar em massa registros filtrados. Apenas usuários com permissões de edição para os registros podem atualizá-los.',
    'config.app.form.isBulkUpdateEnabled.label': 'Habilitar recurso de atualização em massa',
    'config.app.form.isBulkUpdaterControlEnabled.title': 'Restrições de atualização em massa',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      'Além das configurações de permissão padrão do aplicativo, você pode definir permissões de atualização em massa exclusivas do plugin. Se esta configuração for habilitada, apenas os usuários especificados poderão usá-la.',
    'config.app.form.isBulkUpdaterControlEnabled.label':
      'Restringir usuários que podem atualizar em massa',
    'config.app.form.bulkUpdaters.title': 'Usuários que podem atualizar em massa',
    'config.app.form.bulkUpdaters.description':
      'Defina os usuários que podem atualizar em massa. Apenas os usuários, grupos e organizações especificados podem usar o recurso de atualização em massa.',
    'config.app.form.extractedInputs.type.multiSelect': 'Seleção múltipla',
    'config.app.form.isViewFieldsControlEnabled.title':
      'Controle sobre os campos de exibição na tela',
    'config.error.migration.title': 'Erro ao carregar a configuração',
    'config.error.migration.description':
      'Ocorreu um erro ao carregar a configuração do plugin salva. As configurações podem estar corrompidas ou a migração de uma versão mais antiga pode ter falhado.',
    'config.error.migration.errorDetails': 'Detalhes do Erro',
    'config.error.migration.recoverySteps': 'Para resolver este problema, siga estas etapas:',
    'config.error.migration.step1':
      'Clique no botão "Redefinir Configurações" para restaurar o estado inicial',
    'config.error.migration.step2': 'Reconfigure as configurações necessárias',
    'config.error.migration.step3': 'Clique no botão "Salvar" para salvar as configurações',
    'config.error.migration.resetButton': 'Redefinir Configurações',
    'config.error.migration.resetSuccess':
      'As configurações foram redefinidas. Reconfigure e salve.',
    'config.error.migration.resetFailed':
      'Falha ao redefinir configurações. Recarregue a página e tente novamente.',
  },
  th: {
    'common.close': 'ปิด',
    'common.autocomplete.options.appName': 'แอป: {0}',
    'common.autocomplete.options.fieldCode': 'รหัส: {0}',

    'common.loading.retry': 'กำลังลองใหม่',
    'common.error.occurred': 'เกิดข้อผิดพลาด',
    'common.error.hints': 'คำแนะนำในการแก้ไขข้อผิดพลาด',
    'common.error.retry.title': 'ลองใหม่',
    'common.error.retry.description': 'คลิกปุ่ม "ลองใหม่" ด้านล่างเพื่อทำงานอีกครั้ง',
    'common.error.retry.button': 'ลองใหม่',
    'common.error.latestVersion.title': 'ติดตั้งปลั๊กอินเวอร์ชันล่าสุด',
    'common.error.latestVersion.description1': 'การติดตั้งปลั๊กอินเวอร์ชันล่าสุดอาจช่วยแก้ไขปัญหาได้',
    'common.error.latestVersion.description2': 'ดาวน์โหลดเวอร์ชันล่าสุดจากลิงก์ด้านล่างและติดตั้งใหม่',
    'common.error.latestVersion.button': 'ดาวน์โหลดเวอร์ชันล่าสุด',
    'common.error.updateSettings.title': 'อัปเดตการตั้งค่าปลั๊กอิน',
    'common.error.updateSettings.description':
      'การตั้งค่าปลั๊กอินที่บันทึกไว้อาจล้าสมัยแล้ว อัปเดตการตั้งค่าปลั๊กอินโดยทำตามขั้นตอนเหล่านี้',
    'common.error.updateSettings.steps.1': 'เปิดหน้าจอการตั้งค่าปลั๊กอิน',
    'common.error.updateSettings.steps.2': 'คลิกปุ่ม "บันทึก" โดยไม่เปลี่ยนการตั้งค่า',
    'common.error.updateSettings.steps.3': 'อัปเดตแอป',
    'common.error.updateSettings.steps.4': 'ตรวจสอบว่าการทำงานดีขึ้นหรือไม่',
    'common.error.updateSettings.steps.5': '-- หากการทำงานไม่ดีขึ้น ให้ทำตามขั้นตอนเพิ่มเติมเหล่านี้ --',
    'common.error.updateSettings.steps.6': 'เปิดหน้าจอการตั้งค่าปลั๊กอินอีกครั้งและคลิกปุ่มรีเซ็ตที่มุมล่างขวา',
    'common.error.updateSettings.steps.7': 'ทำการตั้งค่าที่จำเป็นและคลิกปุ่ม "บันทึก"',
    'common.error.updateSettings.steps.8': 'อัปเดตแอป',
    'common.error.updateSettings.steps.9': 'ตรวจสอบว่าการทำงานดีขึ้นหรือไม่',
    'common.error.inquiry.title': 'ติดต่อสอบถาม',
    'common.error.inquiry.description':
      'หากปัญหายังคงเกิดขึ้นหลังจากลองทุกวิธีข้างต้นแล้ว โปรดติดต่อนักพัฒนาพร้อมรายละเอียดข้อผิดพลาดด้านล่าง',
    'common.error.inquiry.button': 'ติดต่อ',
    'common.error.pluginId': 'ID ปลั๊กอิน',
    'common.error.pluginName': 'ชื่อปลั๊กอิน',
    'common.error.version': 'เวอร์ชัน',
    'common.error.errorMessage': 'ข้อความแสดงข้อผิดพลาด',
    'common.error.unknownError': 'ข้อผิดพลาดที่ไม่ทราบสาเหตุ',
    'common.error.errorStack': 'Error Stack',
    'common.error.errorDetails': 'รายละเอียดข้อผิดพลาด',

    'common.config.resetButton.tooltip': 'รีเซ็ตการตั้งค่าปลั๊กอิน',
    'common.config.resetDialog.title': 'รีเซ็ตการตั้งค่า',
    'common.config.resetDialog.message':
      'การดำเนินการนี้จะรีเซ็ตการตั้งค่าปลั๊กอินกลับสู่สถานะเริ่มต้น คุณแน่ใจหรือไม่?',
    'common.config.resetDialog.execute': 'ดำเนินการ',
    'common.config.resetDialog.cancel': 'ยกเลิก',
    'common.config.resetSuccess': 'รีเซ็ตการตั้งค่าสำเร็จ',

    'common.userType.user': 'ผู้ใช้',
    'common.userType.group': 'กลุ่ม',
    'common.userType.organization': 'องค์กร',
    'common.userType.userName': 'ชื่อผู้ใช้',
    'common.userType.groupName': 'ชื่อกลุ่ม',
    'common.userType.organizationName': 'ชื่อองค์กร',

    'common.tooltip.recordDetail': 'รายละเอียดเรคคอร์ด',
    'common.tooltip.recordEdit': 'แก้ไขเรคคอร์ด',
    'common.tooltip.recordDelete': 'ลบเรคคอร์ด',
    'common.tooltip.lookupCopyField': 'ฟิลด์นี้ไม่สามารถแก้ไขได้เนื่องจากตั้งค่าเป็นปลายทางคัดลอกของฟิลด์ lookup',
    'common.tooltip.noEditPermission': 'ไม่มีสิทธิ์แก้ไข',

    'common.cache.inProgress': 'แคชกำลังดำเนินการ อาจยังมีเรคคอร์ดที่ตรงกับเงื่อนไขอยู่',
    'common.rows': '{0} แถว',
    'common.reload': 'โหลดใหม่',

    'config.app.root.loading': 'กำลังรอการเรนเดอร์หน้าจอ',
    'config.app.config.loading': 'กำลังดึงข้อมูลการกำหนดค่า',
    'config.app.form.tabs.basic': 'การตั้งค่าพื้นฐาน',
    'config.app.form.tabs.appearance': 'การแสดงผลและรูปลักษณ์',
    'config.app.form.tabs.operations': 'การดำเนินการข้อมูล',
    'config.app.form.tabs.search': 'การค้นหา',
    'config.app.form.tabs.advanced': 'ขั้นสูง',
    'config.app.form.view-id.title': 'การตั้งค่ารายการสำหรับแสดงตาราง',
    'config.app.form.view-id.description.1':
      'โปรดเลือกรายการเพื่อใช้งานฟังก์ชันการค้นหา สามารถเลือกได้เฉพาะรายการที่มีรูปแบบการแสดงผล "กำหนดเอง" เท่านั้น การเปลี่ยนแปลงการตั้งค่านี้ต้องใช้สิทธิ์ผู้ดูแลระบบ',
    'config.app.form.view-id.label': 'ชื่อรายการ',
    'config.app.form.view-id.error.title': 'ไม่สามารถดึงรายการได้ โปรดตรวจสอบการตั้งค่า kintone',
    'config.app.form.view-fields.title': 'การตั้งค่าฟิลด์ที่แสดงในตาราง',
    'config.app.form.view-fields.description.1':
      'ตั้งค่าฟิลด์ที่จะแสดงในรายการ ค่าที่ป้อนในแบบฟอร์มการค้นหาจะค้นหาเฉพาะฟิลด์ที่เลือกในการตั้งค่านี้เท่านั้น',
    'config.app.form.view-fields.description.2':
      'หากคุณระบุความกว้างการแสดงผลที่น้อยกว่าความกว้างของอักขระของหัวเรื่อง การแสดงผลอาจถูกตัดทอน หากคุณตั้งค่าความกว้างการแสดงผลเป็น 0 ความกว้างจะปรับอัตโนมัติตามเนื้อหา',
    'config.app.form.view-fields.fieldCode.label': 'ฟิลด์เป้าหมาย',
    'config.app.form.view-fields.width.label': 'ความกว้างการแสดงผล',
    'config.app.form.view-fields.tooltip.showDetail': 'เปิดการตั้งค่าละเอียดสำหรับฟิลด์นี้',
    'config.app.form.view-fields.tooltip.addField': 'เพิ่มฟิลด์การแสดงผล',
    'config.app.form.view-fields.tooltip.deleteField': 'ลบฟิลด์การแสดงผลนี้',
    'config.app.form.view-fields.detailSetting.title': 'การตั้งค่าละเอียดของ {0}',
    'config.app.form.view-fields.isEditable.title': 'การแสดงในหน้าจอแก้ไข',
    'config.app.form.view-fields.isEditable.description': 'หากปิดสวิตช์ จะไม่แสดงในหน้าจอแก้ไข',
    'config.app.form.view-fields.isEditable.label': 'แสดงในหน้าจอแก้ไข',
    'config.app.form.view-fields.displayName.title': 'ชื่อการแสดงผล',
    'config.app.form.view-fields.displayName.description': 'หากตั้งค่าไว้ จะแสดงค่านี้แทนชื่อฟิลด์มาตรฐาน',
    'config.app.form.view-fields.displayName.label': 'ชื่อการแสดงผล',
    'config.app.form.view-fields.nowrap.title': 'การตั้งค่าการตัดบรรทัด',
    'config.app.form.view-fields.nowrap.description':
      'มีผลเฉพาะเมื่อตั้งค่าความกว้างของฟิลด์แล้วเท่านั้น หากปิดสวิตช์ ข้อความที่ไม่พอดีกับความกว้างเริ่มต้นจะถูกตัดบรรทัด หากเปิดสวิตช์ ข้อความจะไม่ถูกตัดบรรทัดและจะแสดงแถบเลื่อนหากไม่พอดีกับความกว้างเริ่มต้น',
    'config.app.form.view-fields.nowrap.label': 'ไม่ตัดบรรทัดข้อความในเซลล์',
    'config.app.form.view-type.title': 'การตั้งค่าประเภทการแสดงผล',
    'config.app.form.view-type.description.1':
      'ตั้งค่าวิธีการแสดงผลเรคคอร์ด หากคุณเลือกประเภทการ์ด ฟิลด์แนบไฟล์แรกจากฟิลด์ที่แสดงจะถูกอ้างอิงสำหรับรูปภาพ',
    'config.app.form.view-type.label': 'ประเภทการแสดงผล',
    'config.app.form.view-type.table': 'รูปแบบตาราง',
    'config.app.form.view-type.card': 'รูปแบบการ์ด',
    'config.app.form.isViewTypeControlEnabled.description':
      'หากเปิดใช้งานการตั้งค่านี้ จะแสดงแบบฟอร์มที่อนุญาตให้เปลี่ยนประเภทการแสดงผลของรายการ',
    'config.app.form.isViewTypeControlEnabled.label': 'อนุญาตให้เปลี่ยนประเภทการแสดงผลจากรายการ',
    'config.app.form.table-density.title': 'การตั้งค่าระยะห่างของตาราง',
    'config.app.form.table-density.description.1':
      'ตั้งค่าระยะห่างของตาราง มาตรฐานจะคงระยะห่างปัจจุบัน ส่วนกะทัดรัดจะลดระยะห่างและแสดงเส้นแบ่งแถว',
    'config.app.form.table-density.label': 'ระยะห่างของตาราง',
    'config.app.form.table-density.default': 'มาตรฐาน',
    'config.app.form.table-density.compact': 'กะทัดรัด',
    'config.app.form.isTableDensityControlShown.description':
      'หากเปิดใช้งานการตั้งค่านี้ จะแสดงปุ่มสำหรับเปลี่ยนระยะห่างของตารางในรายการ',
    'config.app.form.isTableDensityControlShown.label': 'อนุญาตให้เปลี่ยนระยะห่างของตารางจากรายการ',
    'config.app.form.paginationChunk.label': 'จำนวนเรคคอร์ดที่แสดงต่อหน้า',
    'config.app.form.isPaginationChunkControlShown.description':
      'หากเปิดใช้งานการตั้งค่านี้ จะแสดงแบบฟอร์มที่อนุญาตให้เปลี่ยนจำนวนเรคคอร์ดที่แสดงต่อหน้า',
    'config.app.form.isPaginationChunkControlShown.label': 'อนุญาตให้เปลี่ยนจำนวนการแสดงผลจากรายการ',
    'config.app.form.pagination.title': 'การตั้งค่าการแบ่งหน้า',
    'config.app.form.pagination.description.1':
      'คุณสามารถเปลี่ยนจำนวนเรคคอร์ดที่แสดงต่อหน้าได้ ในสภาพแวดล้อมที่มีสเปคต่ำ การลดจำนวนเรคคอร์ดที่แสดงอาจช่วยปรับปรุงประสิทธิภาพ',
    'config.app.form.sortCriteria.title': 'การตั้งค่าเกณฑ์การเรียงลำดับของรายการ',
    'config.app.form.isViewSortConditionEnabled.description':
      'ตั้งค่าว่าจะใช้เกณฑ์การเรียงลำดับที่ตั้งไว้ในรายการเป้าหมายกับรายการของปลั๊กอินหรือไม่ หากปิดใช้งานการตั้งค่านี้ รายการของปลั๊กอินจะแสดงเรคคอร์ดใหม่ล่าสุดเสมอ',
    'config.app.form.isViewSortConditionEnabled.label': 'เปิดใช้งานเกณฑ์การเรียงลำดับของรายการ',
    'config.app.form.isSortable.title': 'การตั้งค่าการเรียงลำดับรายการ',
    'config.app.form.isSortable.description':
      'หากเปิดใช้งานการตั้งค่านี้ คุณสามารถเรียงลำดับเรคคอร์ดจากน้อยไปมากหรือมากไปน้อยโดยคลิกที่หัวเรื่องของรายการ ฟิลด์บางประเภทอาจไม่สามารถเรียงลำดับได้',
    'config.app.form.isSortable.label': 'เปิดใช้งานการเรียงลำดับรายการ',
    'config.app.form.csvExport.title': 'การตั้งค่าการส่งออก CSV',
    'config.app.form.csvExport.description':
      'หากเปิดใช้งานการตั้งค่านี้ ปุ่มส่งออก CSV จะแสดงในรายการ รายการที่ส่งออกจะถูกกรองตามค่าที่ป้อนในแบบฟอร์มการค้นหา โปรดทราบว่าไม่เข้ากันกับฟังก์ชันการส่งออก CSV มาตรฐานของ kintone',
    'config.app.form.isCsvExportEnabled.label': 'เปิดใช้งานฟังก์ชันการส่งออก CSV',
    'config.app.form.isCsvDownloaderControlEnabled.title': 'ข้อจำกัดการดาวน์โหลด CSV',
    'config.app.form.isCsvDownloaderControlEnabled.description':
      'นอกจากการตั้งค่าสิทธิ์มาตรฐานของแอป คุณยังสามารถตั้งค่าสิทธิ์การดาวน์โหลด CSV เฉพาะของปลั๊กอินได้ หากเปิดใช้งานการตั้งค่านี้ ผู้ใช้ที่ไม่ได้ระบุจะไม่สามารถใช้ฟังก์ชันการดาวน์โหลด CSV ของปลั๊กอินได้',
    'config.app.form.isCsvDownloaderControlEnabled.label': 'จำกัดผู้ใช้ที่สามารถดาวน์โหลด CSV ได้',
    'config.app.form.csvDownloaders.title': 'ผู้ใช้ที่สามารถดาวน์โหลด CSV ได้',
    'config.app.form.csvDownloaders.description':
      'กำหนดผู้ใช้ที่สามารถดาวน์โหลด CSV ได้ เฉพาะผู้ใช้ กลุ่ม และองค์กรที่ระบุเท่านั้นที่สามารถใช้ฟังก์ชันการดาวน์โหลด CSV ได้',
    'config.app.form.editFeatures.title': 'การตั้งค่าฟีเจอร์การแก้ไข',
    'config.app.form.isEditable.description':
      'ยกเว้นฟิลด์บางประเภท คุณสามารถแก้ไขแต่ละฟิลด์ของเรคคอร์ดจากรายการได้ เฉพาะผู้ใช้ที่มีสิทธิ์แก้ไขเรคคอร์ดเท่านั้นที่สามารถแก้ไขได้',
    'config.app.form.isEditable.label': 'เปิดใช้งานการแก้ไขในรายการ',
    'config.app.form.isInlineCellEditingEnabled.description':
      'การดับเบิลคลิกที่เซลล์จะทำให้สามารถแก้ไขเฉพาะฟิลด์นั้นแบบ inline ได้ การตั้งค่านี้จะทำงานเฉพาะเมื่อเปิดใช้งาน "เปิดใช้งานการแก้ไขในรายการ" เท่านั้น',
    'config.app.form.isInlineCellEditingEnabled.label':
      'เปิดใช้งานการแก้ไข inline ด้วยการดับเบิลคลิกที่เซลล์',
    'config.app.form.isEditorControlEnabled.title': 'ข้อจำกัดฟีเจอร์การแก้ไข',
    'config.app.form.isEditorControlEnabled.description':
      'นอกเหนือจากการตั้งค่าสิทธิ์มาตรฐานของแอป คุณสามารถตั้งค่าสิทธิ์การแก้ไขเฉพาะของปลั๊กอินได้ หากเปิดใช้งานการตั้งค่านี้ ผู้ใช้ที่ไม่ได้ระบุจะไม่สามารถใช้ฟีเจอร์การแก้ไขของปลั๊กอินได้ ไม่มีผลต่อการแก้ไขในหน้าจอรายละเอียดมาตรฐานของ kintone',
    'config.app.form.isEditorControlEnabled.label': 'จำกัดผู้ใช้ที่สามารถแก้ไขได้',
    'config.app.form.editors.title': 'ผู้ใช้ที่สามารถแก้ไขได้',
    'config.app.form.editors.description':
      'ตั้งค่าผู้ใช้ที่สามารถแก้ไขได้ เฉพาะผู้ใช้ กลุ่ม และองค์กรที่ระบุเท่านั้นที่สามารถใช้ฟีเจอร์การแก้ไขของปลั๊กอินได้ ไม่มีผลต่อฟังก์ชันการแก้ไขเรคคอร์ดมาตรฐานของ kintone',
    'config.form.user.type.user': 'ผู้ใช้',
    'config.form.user.type.group': 'กลุ่ม',
    'config.form.user.type.organization': 'องค์กร',
    'config.form.user.label.user': 'ชื่อผู้ใช้',
    'config.form.user.label.group': 'ชื่อกลุ่ม',
    'config.form.user.label.organization': 'ชื่อองค์กร',
    'config.form.permission.scope': 'ขอบเขตสิทธิ์',
    'config.app.form.deleteFeatures.title': 'การตั้งค่าฟีเจอร์การลบ',
    'config.app.form.isDeletable.description':
      'คุณสามารถลบเรคคอร์ดจากรายการได้ เฉพาะผู้ใช้ที่มีสิทธิ์ลบเรคคอร์ดเท่านั้นที่สามารถลบได้',
    'config.app.form.isDeletable.label': 'เปิดใช้งานการลบในรายการ',
    'config.app.form.isDeleterControlEnabled.title': 'ข้อจำกัดฟีเจอร์การลบ',
    'config.app.form.isDeleterControlEnabled.description':
      'นอกเหนือจากการตั้งค่าสิทธิ์มาตรฐานของแอป คุณสามารถตั้งค่าสิทธิ์การลบเฉพาะของปลั๊กอินได้ หากเปิดใช้งานการตั้งค่านี้ ผู้ใช้ที่ไม่ได้ระบุจะไม่สามารถใช้ฟีเจอร์การลบของปลั๊กอินได้ ไม่มีผลต่อฟังก์ชันการลบมาตรฐานของ kintone',
    'config.app.form.isDeleterControlEnabled.label': 'จำกัดผู้ใช้ที่สามารถลบได้',
    'config.app.form.deleters.title': 'ผู้ใช้ที่สามารถลบได้',
    'config.app.form.deleters.description':
      'ตั้งค่าผู้ใช้ที่สามารถลบได้ เฉพาะผู้ใช้ กลุ่ม และองค์กรที่ระบุเท่านั้นที่สามารถใช้ฟีเจอร์การลบของปลั๊กอินได้ ไม่มีผลต่อฟังก์ชันการลบเรคคอร์ดมาตรฐานของ kintone',
    'config.app.form.extractedInputs.title': 'แบบฟอร์มการค้นหาเพิ่มเติม',
    'config.app.form.extractedInputs.description':
      'นอกเหนือจากแบบฟอร์มการค้นหามาตรฐานของปลั๊กอินที่เป้าหมายทุกฟิลด์ คุณสามารถเพิ่มแบบฟอร์มการค้นหาที่เป้าหมายเฉพาะฟิลด์ที่กำหนดได้ แบบฟอร์มการค้นหาที่เพิ่มสามารถใช้ร่วมกับแบบฟอร์มการค้นหาที่เป้าหมายทุกฟิลด์ได้',
    'config.app.form.extractedInputs.type.label': 'ประเภทการค้นหา',
    'config.app.form.extractedInputs.type.text': 'ข้อความ',
    'config.app.form.extractedInputs.type.dropdown': 'เมนูแบบเลื่อนลง',
    'config.app.form.extractedInputs.type.date': 'วันที่',
    'config.app.form.extractedInputs.type.month': 'เดือน',
    'config.app.form.extractedInputs.type.year': 'ปี',
    'config.app.form.extractedInputs.fieldCode.label': 'ฟิลด์เป้าหมาย',
    'config.app.form.extractedInputs.tooltip.addField': 'เพิ่มฟิลด์การแสดงผล',
    'config.app.form.extractedInputs.tooltip.deleteField': 'ลบฟิลด์การแสดงผลนี้',
    'config.app.form.advancedSettings.title': 'ตัวเลือกขั้นสูง',
    'config.app.form.fuzzySearch.title': 'การตั้งค่าการค้นหาแบบคลุมเครือ',
    'config.app.form.isCaseSensitive.label': 'แยกตัวพิมพ์ใหญ่และเล็กเมื่อกรอง',
    'config.app.form.isKatakanaSensitive.label': 'แยกคาตาคานะและฮิรางานะเมื่อกรอง',
    'config.app.form.isHankakuKatakanaSensitive.label':
      'แยกคาตาคานะครึ่งความกว้างและเต็มความกว้างเมื่อกรอง',
    'config.app.form.isZenkakuEisujiSensitive.label':
      'แยกตัวอักษรและตัวเลขเต็มความกว้างและครึ่งความกว้างเมื่อกรอง',
    'config.app.form.isHebonSensitive.label': 'แยกตัวอักษร (โรมาจิ) และคานะเมื่อกรอง',
    'config.app.form.searchSettings.title': 'การตั้งค่าการค้นหา',
    'config.app.form.isAllFieldsSearchEnabled.label': 'ค้นหาทุกฟิลด์',
    'config.app.form.isAllFieldsSearchEnabled.description':
      'เมื่อเปิดใช้งาน ฟิลด์ที่ไม่ได้กำหนดค่าเป็นฟิลด์การแสดงผลจะรวมอยู่ในการค้นหาด้วย สำหรับแอปที่มีฟิลด์จำนวนมาก อาจลดประสิทธิภาพการทำงาน',
    'config.app.form.isViewFieldsControlEnabled.label': 'อนุญาตให้เพิ่ม/ลบฟิลด์การแสดงผลบนหน้าจอ',
    'config.app.form.isViewFieldsControlEnabled.description':
      'เมื่อเปิดใช้งาน ปุ่ม "การตั้งค่าฟิลด์" จะแสดงบนหน้าจอรายการ ทำให้ผู้ใช้สามารถเปลี่ยนฟิลด์ที่แสดงได้แบบไดนามิก การเปิดใช้งานตัวเลือกนี้จะดึงข้อมูลฟิลด์ทั้งหมด',
    'config.app.form.frozenFieldCount.title': 'คอลัมน์คงที่',
    'config.app.form.frozenFieldCount.description':
      'คงที่จำนวนคอลัมน์ฟิลด์ที่ระบุจากด้านซ้าย คอลัมน์คงที่จะยังคงมองเห็นได้ระหว่างการเลื่อนในแนวนอน',
    'config.app.form.frozenFieldCount.label': 'จำนวนคอลัมน์คงที่',
    'config.app.form.frozenFieldCount.none': 'ไม่มี',
    'config.app.form.formatRules.title': 'การจัดรูปแบบตามเงื่อนไข',
    'config.app.form.formatRules.description':
      'ตั้งกฎเพื่อเปลี่ยนสีพื้นหลังหรือสีตัวอักษรของแถวหรือเซลล์ตามค่าของฟิลด์ เมื่อกฎหลายข้อถูกนำไปใช้กับเป้าหมายเดียวกัน กฎหลังจะมีความสำคัญมากกว่า',
    'config.app.form.formatRules.fieldCode.label': 'ฟิลด์ที่ต้องการประเมิน',
    'config.app.form.formatRules.conditionType.label': 'เงื่อนไข',
    'config.app.form.formatRules.conditionType.always': 'เสมอ',
    'config.app.form.formatRules.conditionType.empty': 'ว่างเปล่า',
    'config.app.form.formatRules.conditionType.full': 'ไม่ว่างเปล่า',
    'config.app.form.formatRules.conditionType.equal': 'เท่ากับ',
    'config.app.form.formatRules.conditionType.notEqual': 'ไม่เท่ากับ',
    'config.app.form.formatRules.conditionType.greater': 'มากกว่า',
    'config.app.form.formatRules.conditionType.less': 'น้อยกว่า',
    'config.app.form.formatRules.conditionType.includes': 'ประกอบด้วย',
    'config.app.form.formatRules.conditionType.notIncludes': 'ไม่ประกอบด้วย',
    'config.app.form.formatRules.conditionValue.label': 'ค่า',
    'config.app.form.formatRules.targetType.label': 'นำไปใช้กับ',
    'config.app.form.formatRules.targetType.row': 'ทั้งแถว',
    'config.app.form.formatRules.targetType.cell': 'เซลล์เฉพาะ',
    'config.app.form.formatRules.targetFieldCode.label': 'ฟิลด์เซลล์เป้าหมาย',
    'config.app.form.formatRules.targetFieldCode.fileIcon': 'ไอคอนไฟล์ (คอลัมน์แรก)',
    'config.app.form.formatRules.targetFieldCode.editDeleteIcon': 'ไอคอนแก้ไข/ลบ (คอลัมน์สุดท้าย)',
    'config.app.form.formatRules.backgroundColor.label': 'พื้นหลัง',
    'config.app.form.formatRules.fontColor.label': 'สีตัวอักษร',
    'config.app.form.formatRules.conditionType.dateEqual': 'วันที่เท่ากับ',
    'config.app.form.formatRules.conditionType.dateNotEqual': 'วันที่ไม่เท่ากับ',
    'config.app.form.formatRules.conditionType.dateBefore': 'วันที่ก่อน',
    'config.app.form.formatRules.conditionType.dateBeforeOrEqual': 'วันที่ก่อนหรือเท่ากับ',
    'config.app.form.formatRules.conditionType.dateAfter': 'วันที่หลัง',
    'config.app.form.formatRules.conditionType.dateAfterOrEqual': 'วันที่หลังหรือเท่ากับ',
    'config.app.form.formatRules.dateValueType.label': 'ประเภทการระบุวันที่',
    'config.app.form.formatRules.dateValueType.fixed': 'ระบุวันที่',
    'config.app.form.formatRules.dateValueType.relative': 'จำนวนวันสัมพัทธ์',
    'config.app.form.formatRules.dateValueType.preset': 'ค่าที่กำหนดไว้',
    'config.app.form.formatRules.dateValue.label': 'วันที่',
    'config.app.form.formatRules.dateRelativeValue.label': 'ค่า',
    'config.app.form.formatRules.dateRelativeUnit.label': 'หน่วย',
    'config.app.form.formatRules.dateRelativeUnit.day': 'วัน',
    'config.app.form.formatRules.dateRelativeUnit.month': 'เดือน',
    'config.app.form.formatRules.dateRelativeUnit.year': 'ปี',
    'config.app.form.formatRules.datePreset.label': 'ค่าที่กำหนดไว้',
    'config.app.form.formatRules.datePreset.today': 'วันนี้',
    'config.app.form.formatRules.datePreset.yesterday': 'เมื่อวาน',
    'config.app.form.formatRules.datePreset.tomorrow': 'พรุ่งนี้',
    'config.app.form.formatRules.datePreset.lastWeek': 'สัปดาห์ที่แล้ว',
    'config.app.form.formatRules.datePreset.thisWeek': 'สัปดาห์นี้',
    'config.app.form.formatRules.datePreset.nextWeek': 'สัปดาห์หน้า',
    'config.app.form.formatRules.datePreset.lastMonth': 'เดือนที่แล้ว',
    'config.app.form.formatRules.datePreset.thisMonth': 'เดือนนี้',
    'config.app.form.formatRules.datePreset.nextMonth': 'เดือนหน้า',
    'config.app.form.formatRules.datePreset.lastYear': 'ปีที่แล้ว',
    'config.app.form.formatRules.datePreset.thisYear': 'ปีนี้',
    'config.app.form.formatRules.datePreset.nextYear': 'ปีหน้า',
    'config.app.form.formatRules.conditionType.selectIncludes': 'มีค่าใดค่าหนึ่งจาก',
    'config.app.form.formatRules.conditionType.selectNotIncludes': 'ไม่มีค่าใดเลยจาก',
    'config.app.form.formatRules.selectValues.label': 'ตัวเลือก',
    'config.app.form.pageTransition.title': 'การตั้งค่าการเปลี่ยนหน้า',
    'config.app.form.isOpenInNewTab.label': 'เปิดหน้าจอรายละเอียดเรคคอร์ดในแท็บใหม่',
    'config.app.form.recordCache.title': 'การตั้งค่าแคช',
    'config.app.form.recordCache.description':
      'แคชเรคคอร์ด นิยามฟิลด์ และเลย์เอาต์ฟอร์มของแอปไว้ในเบราว์เซอร์ (IndexedDB) เพื่อแสดงรายการทันทีในการเข้าชมครั้งถัดไป แล้วซิงค์กับสถานะล่าสุดโดยอัตโนมัติในเบื้องหลัง ช่วยลดจำนวนการเรียก API และเพิ่มความเร็วในการแสดงผล',
    'config.app.form.isRecordCacheEnabled.label': 'แคชเรคคอร์ดเพื่อเพิ่มความเร็วในการแสดงผล',
    'desktop.recordCache.staleWarning': 'เนื้อหาที่แสดงอาจล้าสมัย โปรดโหลดใหม่เพื่อตรวจสอบสถานะล่าสุด',
    'config.app.form.joinConditions.title': 'JOIN - อ้างอิงและอัปเดตเรคคอร์ดจากแอปอื่น',
    'config.app.form.joinConditions.description':
      'คุณสามารถอ้างอิงและอัปเดตเรคคอร์ดจากแอปอื่นโดยใช้คีย์เฉพาะ เมื่อเพิ่มการตั้งค่าการเชื่อม คุณสามารถเพิ่มฟิลด์จากแอปที่เชื่อมในการตั้งค่าฟิลด์ที่แสดงในตาราง ในเวอร์ชันปัจจุบัน เรคคอร์ดแรกที่ตรงกับข้อมูลคีย์สำหรับแต่ละเรคคอร์ดจะถูกอ้างอิง',

    'config.app.form.createViewButton.label': 'สร้างรายการใหม่',
    'config.app.toast.createView': 'สร้างรายการแล้ว',
    'config.app.toast.createViewFailed': 'ไม่สามารถสร้างรายการได้',
    'config.app.form.importViewFieldsButton.label': 'นำเข้าจากรายการมาตรฐาน kintone',
    'config.app.form.importViewFields.dialog.title': 'เลือกรายการเพื่อนำเข้าข้อมูลฟิลด์',

    'config.error.appInfoRetrievalFailedError': 'ไม่สามารถดึงข้อมูลแอปได้',
    'config.error.appViewsRetrievalFailedError': 'ไม่สามารถดึงข้อมูลรายการของแอปได้',
    'config.error.root-not-found': `HTML ของปลั๊กอินไม่มีองค์ประกอบราก จำเป็นต้องมีองค์ประกอบที่มี id="settings" เพื่อเรนเดอร์การตั้งค่าปลั๊กอิน`,
    'config.app.sidebar.append-button.label': 'การตั้งค่าใหม่',
    'config.app.sidebar.label.heading': 'การตั้งค่า',
    'config.app.sidebar.label.default': 'ไม่ได้ตั้งค่า',
    'config.app.sidebar.toast.delete': 'ลบข้อมูลการตั้งค่าแล้ว',
    'config.app.sidebar.toast.copy': 'คัดลอกข้อมูลการตั้งค่าแล้ว',
    'config.app.sidebar.toast.paste': 'วางข้อมูลการตั้งค่าแล้ว',
    'config.app.sidebar.toast.paste.failure': 'รูปแบบข้อมูลการตั้งค่าไม่ถูกต้อง',
    'config.app.sidebar.toast.paste.error.validation': 'รูปแบบข้อมูลการตั้งค่าไม่ถูกต้อง',

    'config.toast.save': 'บันทึกการตั้งค่าแล้ว',
    'config.toast.reset': 'รีเซ็ตการตั้งค่าแล้ว',
    'config.toast.import': 'นำเข้าข้อมูลการตั้งค่าแล้ว',
    'config.toast.export': 'ส่งออกข้อมูลการตั้งค่าปลั๊กอินแล้ว',
    'config.error.import': 'ไม่สามารถนำเข้าข้อมูลการตั้งค่าได้ โปรดตรวจสอบไฟล์ว่ามีข้อผิดพลาดหรือไม่',
    'config.error.export': 'ไม่สามารถส่งออกข้อมูลการตั้งค่าปลั๊กอินได้ โปรดติดต่อนักพัฒนาปลั๊กอิน',

    'desktop.app.empty.title': 'ไม่พบเรคคอร์ดที่ตรงกับเงื่อนไข',
    'desktop.app.empty.description.1': 'นอกจากเงื่อนไขการค้นหาที่ป้อน เงื่อนไขการกรองของรายการยังถูกใช้ด้วย',
    'desktop.app.empty.description.2': 'หากคุณไม่พบเรคคอร์ดที่ต้องการ โปรดตรวจสอบเงื่อนไขการกรอง',
    'config.app.form.hiddenUntilSearched.title': 'การแสดงผลเมื่อเปิดมุมมอง',
    'config.app.form.hiddenUntilSearched.description':
      'เมื่อเปิดใช้งาน จะไม่แสดงเรคคอร์ดในมุมมองจนกว่าจะป้อนค่าในช่องค้นหาหรือฟอร์มค้นหาเพิ่มเติม การส่งออก CSV และการอัปเดตจำนวนมากก็จะใช้งานไม่ได้จนกว่าจะป้อนเงื่อนไขการค้นหา หากตั้งค่าเริ่มต้นไว้ในฟอร์มค้นหาเพิ่มเติม จะแสดงผลลัพธ์ที่กรองด้วยค่าเริ่มต้นนั้น ตัวเลือกนี้เพียงละเว้นการแสดงผลเท่านั้น และไม่ได้จำกัดการเข้าถึงเรคคอร์ด หากต้องการจำกัดการเข้าถึง โปรดตั้งค่าสิทธิ์การเข้าถึงของแอป',
    'config.app.form.isHiddenUntilSearched.label': 'ไม่แสดงเรคคอร์ดจนกว่าจะป้อนเงื่อนไขการค้นหา',
    'desktop.app.searchPrompt.title': 'โปรดป้อนเงื่อนไขการค้นหา',
    'desktop.app.searchPrompt.description': 'เรคคอร์ดที่ตรงกับเงื่อนไขการค้นหาจะแสดงที่นี่',
    'desktop.app.searchPrompt.loading': 'กำลังเตรียมผลการค้นหา…',
    'desktop.app.searchPrompt.reload': 'ไม่สามารถดึงเรคคอร์ดที่จำเป็นสำหรับการค้นหาได้ โปรดโหลดหน้าใหม่',
    'desktop.app.editor.title': 'แก้ไขเรคคอร์ด',
    'desktop.app.editor.save': 'บันทึก',
    'desktop.app.editor.cancel': 'ยกเลิก',
    'desktop.app.discardConfirm.title': 'ยกเลิกการเปลี่ยนแปลงหรือไม่?',
    'desktop.app.discardConfirm.description': 'การเปลี่ยนแปลงที่ยังไม่ได้บันทึกจะสูญหาย',
    'desktop.app.discardConfirm.continue': 'แก้ไขต่อ',
    'desktop.app.discardConfirm.discard': 'ยกเลิกและปิด',
    'desktop.app.inlineEditor.hint': 'Enter เพื่อบันทึก / Esc เพื่อยกเลิก',
    'desktop.app.inlineEditor.hintSelect': 'คลิกด้านนอกเพื่อบันทึก / Esc เพื่อยกเลิก',
    'desktop.app.inlineEditor.saveFailed': 'บันทึกไม่สำเร็จ แก้ไขค่าแล้วบันทึก หรือกด Esc เพื่อยกเลิก',
    'desktop.app.inlineEditor.hintMultiline': 'Ctrl+Enter เพื่อบันทึก / Esc เพื่อยกเลิก',
    'desktop.app.editor.lookup.success': 'ดึงข้อมูลจากแหล่งอ้างอิงแล้ว',
    'desktop.app.toast.recordUpdated': 'อัปเดตเรคคอร์ดแล้ว',
    'desktop.app.toast.partialRecordUpdated': 'อัปเดตเรคคอร์ดแล้ว แต่ไม่สามารถอัปเดต {0} เรคคอร์ดได้ ({1})',
    'desktop.app.toast.recordUpdateFailed': 'ไม่สามารถอัปเดตเรคคอร์ดได้',
    'desktop.app.toast.recordUpdateFailedWithMessage': 'ไม่สามารถอัปเดตเรคคอร์ดได้ ({0})',
    'desktop.app.toast.recordDeleted': 'ลบเรคคอร์ดแล้ว',
    'desktop.app.toast.recordDeleteFailed': 'ไม่สามารถลบเรคคอร์ดได้',
    'desktop.app.toast.csvExport': 'ส่งออก CSV แล้ว',
    'desktop.app.toast.csvExportFailed': 'ไม่สามารถส่งออก CSV ได้',
    'desktop.app.toast.pluginConditionRetrievalError': 'ไม่สามารถดึงข้อมูลการตั้งค่าปลั๊กอินได้',
    'desktop.app.toast.recordNotFound': 'ไม่สามารถส่งออก CSV ได้เนื่องจากไม่มีเรคคอร์ดเป้าหมาย',
    'desktop.app.tooltip.csvExport': 'ส่งออกไฟล์ CSV ด้วยเงื่อนไขการค้นหาปัจจุบัน',
    'desktop.app.tableDensity.label': 'ระยะห่างของตาราง',
    'desktop.app.tableDensity.default': 'เลย์เอาต์มาตรฐาน',
    'desktop.app.tableDensity.compact': 'เลย์เอาต์กะทัดรัด',
    'desktop.error.domainCursorCreationLimitReachedError':
      'ถึงขีดจำกัดการสร้างเคอร์เซอร์ในโดเมนที่คุณใช้งานแล้ว โปรดลองอีกครั้งหลังจากผ่านไปสักพัก',
    'desktop.error.appInfoRetrievalFailedError': 'ไม่สามารถดึงข้อมูลแอปได้',
    'desktop.error.unknownError': 'เกิดข้อผิดพลาด โปรดลองอีกครั้งหลังจากผ่านไปสักพัก',
    'desktop.error.view.title': 'เกิดข้อผิดพลาด',
    'desktop.error.view.reload': 'โหลดใหม่',
    'desktop.error.view.detailSummary': 'แสดงรายละเอียดข้อผิดพลาด',
    'desktop.error.invalidFilterEntity.title':
      'เงื่อนไขการกรองของรายการอ้างอิงถึงผู้ใช้ที่ไม่มีอยู่แล้ว',
    'desktop.error.invalidFilterEntity.description':
      'ไม่สามารถดึงเรคคอร์ดได้ เนื่องจากผู้ใช้ กลุ่ม หรือองค์กรที่ระบุไว้ในเงื่อนไขการกรองของรายการนี้ถูกลบไปแล้ว',
    'desktop.error.invalidFilterEntity.stepsTitle': 'วิธีแก้ไข (ต้องมีสิทธิ์ผู้ดูแลระบบของแอป)',
    'desktop.error.invalidFilterEntity.steps.1':
      'เปิดการตั้งค่าแอป และเปิดการตั้งค่าของรายการนี้จาก "รายการ"',
    'desktop.error.invalidFilterEntity.steps.2':
      'ตรวจสอบผู้ใช้ กลุ่ม และองค์กรที่ระบุไว้ในเงื่อนไขการกรอง',
    'desktop.error.invalidFilterEntity.steps.3':
      'นำผู้ใช้ กลุ่ม หรือองค์กรที่ถูกลบออกจากเงื่อนไข หรือเปลี่ยนเป็นเงื่อนไขอื่น',
    'desktop.error.invalidFilterEntity.steps.4': 'บันทึกการตั้งค่าและอัปเดตแอป',
    'desktop.error.invalidFilterEntity.note':
      'รายการมาตรฐานของ kintone จะไม่แสดงข้อผิดพลาดในกรณีนี้ จึงสังเกตเห็นปัญหาของเงื่อนไขได้ยาก',

    'desktop.bulkUpdate.title': 'อัปเดตเรคคอร์ดเป็นกลุ่ม',
    'desktop.bulkUpdate.targetRecordsCount': 'เรคคอร์ดเป้าหมาย: {0}',
    'desktop.bulkUpdate.field': 'ฟิลด์ที่จะอัปเดต',
    'desktop.bulkUpdate.value': 'ค่า',
    'desktop.bulkUpdate.valueHint': 'เรคคอร์ดเป้าหมายทั้งหมดจะถูกอัปเดตเป็นค่านี้',
    'desktop.bulkUpdate.clearValue': 'ล้างค่า',
    'desktop.bulkUpdate.cancel': 'ยกเลิก',
    'desktop.bulkUpdate.button': 'อัปเดตเป็นกลุ่ม',
    'desktop.bulkUpdate.success': 'อัปเดต {0} เรคคอร์ดแล้ว',
    'desktop.bulkUpdate.partialFailureWarning':
      'บางเรคคอร์ดอาจได้รับการอัปเดตไปแล้ว โปรดโหลดรายการใหม่เพื่อตรวจสอบสถานะล่าสุด',
    'desktop.bulkUpdate.notReady':
      'ไม่สามารถอัปเดตเป็นกลุ่มได้จนกว่าจะโหลดเรคคอร์ดทั้งหมดเสร็จ โปรดรอจนกว่าจำนวนเรคคอร์ดเป้าหมายจะแน่นอน',
    'desktop.bulkUpdate.reloadRequired':
      'ไม่สามารถอัปเดตเป็นกลุ่มได้ เนื่องจากโหลดเรคคอร์ดล่าสุดไม่สำเร็จ โปรดโหลดรายการใหม่',
    'desktop.bulkUpdate.confirmMessage':
      'ฟิลด์ "{1}" ของ {0} เรคคอร์ดจะถูกอัปเดตเป็นค่าต่อไปนี้ การดำเนินการนี้ไม่สามารถย้อนกลับได้',
    'desktop.bulkUpdate.confirmClearMessage':
      'ฟิลด์ "{1}" ของ {0} เรคคอร์ดจะถูกล้างค่า การดำเนินการนี้ไม่สามารถย้อนกลับได้',
    'desktop.bulkUpdate.confirmButton': 'อัปเดต {0} เรคคอร์ด',
    'desktop.bulkUpdate.back': 'ย้อนกลับ',
    'desktop.bulkUpdate.next': 'ตรวจสอบ',

    'common.auth.serverError': 'เกิดข้อผิดพลาดของเซิร์ฟเวอร์ โปรดติดต่อผู้ดูแลระบบ',
    'common.auth.licenseExpired': 'ใบอนุญาตหมดอายุแล้ว',
    'common.auth.licenseInvalid': 'ใบอนุญาตไม่ถูกต้อง',
    'common.config.plusOnly': 'ฟีเจอร์นี้ใช้ได้เฉพาะในปลั๊กอิน Smart View Plus เท่านั้น',
    'common.config.freeEdition.singleInputOnly': 'เวอร์ชันฟรีสามารถตั้งค่าฟอร์มค้นหาแบบกรองได้เพียง 1 รายการ',
    'common.config.freeEdition.singleRuleOnly': 'เวอร์ชันฟรีสามารถตั้งค่ากฎการจัดรูปแบบได้เพียง 1 รายการ',
    'common.config.freeEdition.singleMinigraphOnly': 'เวอร์ชันฟรีสามารถเปิดใช้มินิกราฟได้เพียง 1 ฟิลด์',
    'common.tooltip.add': 'เพิ่ม',
    'common.tooltip.delete': 'ลบ',
    'config.app.form.view-fields.maxHeight.title': 'ขีดจำกัดความสูงของเซลล์',
    'config.app.form.view-fields.maxHeight.description':
      'ตั้งค่าความสูงสูงสุดของเซลล์ หากตั้งค่าไว้ ความสูงของเซลล์จะคงที่แม้จะมีข้อมูลหลายบรรทัดและจะมีแถบเลื่อนแนวตั้ง หากเว้นว่างไว้ ความสูงจะขยายอัตโนมัติ',
    'config.app.form.view-fields.maxHeight.label': 'ความสูงสูงสุด (พิกเซล)',
    'config.app.form.view-fields.minigraph.title': 'กราฟขนาดเล็ก',
    'config.app.form.view-fields.minigraph.description': 'แสดงตารางย่อยเป็นกราฟอย่างง่ายแทนที่จะเป็นตาราง',
    'config.app.form.view-fields.minigraph.label': 'แสดงกราฟขนาดเล็ก',
    'config.app.form.view-fields.minigraph.graphType.label': 'ประเภทกราฟ',
    'config.app.form.view-fields.minigraph.valueField.label': 'ฟิลด์ที่จะใช้เป็นค่า',
    'config.app.form.view-fields.minigraph.labelField.label': 'ฟิลด์ที่จะใช้เป็นป้ายกำกับ',
    'config.app.form.view-fields.minigraph.graphType.bar': 'กราฟแท่ง',
    'config.app.form.view-fields.minigraph.graphType.stackedBar': 'กราฟแท่งซ้อน (แนวนอน)',
    'config.app.form.view-fields.minigraph.graphType.pie': 'กราฟวงกลม',
    'config.app.form.bulkUpdate.title': 'การตั้งค่าการอัปเดตเป็นกลุ่ม',
    'config.app.form.isBulkUpdateEnabled.description':
      'คุณสามารถอัปเดตเรคคอร์ดที่กรองแล้วเป็นกลุ่มได้ เฉพาะผู้ใช้ที่มีสิทธิ์แก้ไขเรคคอร์ดเท่านั้นที่สามารถทำการอัปเดตได้',
    'config.app.form.isBulkUpdateEnabled.label': 'เปิดใช้งานคุณสมบัติการอัปเดตเป็นกลุ่ม',
    'config.app.form.isBulkUpdaterControlEnabled.title': 'ข้อจำกัดคุณสมบัติการอัปเดตเป็นกลุ่ม',
    'config.app.form.isBulkUpdaterControlEnabled.description':
      'นอกจากการตั้งค่าสิทธิ์มาตรฐานของแอปแล้ว คุณสามารถกำหนดสิทธิ์การอัปเดตเป็นกลุ่มเฉพาะสำหรับปลั๊กอินได้ หากเปิดใช้งาน เฉพาะผู้ใช้ที่กำหนดเท่านั้นที่สามารถใช้งานได้',
    'config.app.form.isBulkUpdaterControlEnabled.label': 'จำกัดผู้ใช้ที่สามารถอัปเดตเป็นกลุ่ม',
    'config.app.form.bulkUpdaters.title': 'ผู้ใช้ที่สามารถอัปเดตเป็นกลุ่มได้',
    'config.app.form.bulkUpdaters.description':
      'กำหนดผู้ใช้ที่สามารถอัปเดตเป็นกลุ่มได้ เฉพาะผู้ใช้ กลุ่ม และองค์กรที่ระบุเท่านั้นที่สามารถใช้คุณสมบัตินี้ได้',
    'config.app.form.extractedInputs.type.multiSelect': 'เลือกหลายรายการ',
    'config.app.form.isViewFieldsControlEnabled.title': 'การควบคุมฟิลด์แสดงผลบนหน้าจอ',
    'config.error.migration.title': 'ข้อผิดพลาดในการโหลดการกำหนดค่า',
    'config.error.migration.description':
      'เกิดข้อผิดพลาดในการโหลดการตั้งค่าปลั๊กอินที่บันทึกไว้ การตั้งค่าอาจเสียหายหรือการย้ายจากเวอร์ชันก่อนหน้าอาจล้มเหลว',
    'config.error.migration.errorDetails': 'รายละเอียดข้อผิดพลาด',
    'config.error.migration.recoverySteps': 'เพื่อแก้ไขปัญหานี้ โปรดทำตามขั้นตอนต่อไปนี้:',
    'config.error.migration.step1': 'คลิกปุ่ม "รีเซ็ตการตั้งค่า" เพื่อคืนค่าเป็นค่าเริ่มต้น',
    'config.error.migration.step2': 'กำหนดค่าที่จำเป็นใหม่',
    'config.error.migration.step3': 'คลิกปุ่ม "บันทึก" เพื่อบันทึกการตั้งค่า',
    'config.error.migration.resetButton': 'รีเซ็ตการตั้งค่า',
    'config.error.migration.resetSuccess': 'รีเซ็ตการตั้งค่าแล้ว โปรดกำหนดค่าใหม่และบันทึก',
    'config.error.migration.resetFailed': 'ไม่สามารถรีเซ็ตการตั้งค่าได้ โปรดโหลดหน้าซ้ำแล้วลองอีกครั้ง',
  },
} as const;

export type Language = keyof typeof ui;

export const defaultLang = 'ja' satisfies Language;

const isSupportedLang = (lang: string): lang is Language => lang in ui;

/**
 * 指定された言語に対応する翻訳関数を返します。
 * @param lang - 言語のキー
 * @returns 指定された言語に対応する翻訳関数
 */
export function getTranslations(lang: string = defaultLang) {
  const validLang = isSupportedLang(lang) ? lang : defaultLang;

  return function t(key: keyof (typeof ui)[typeof defaultLang], ...args: string[]): string {
    // @ts-expect-error デフォルト言語以外の設定が不十分な場合は、デフォルト言語の設定を使用します
    let translation: string = ui[validLang][key] ?? ui[defaultLang][key];

    args.forEach((arg, index) => {
      translation = translation.replace(`{${index}}`, arg);
    });

    return translation;
  };
}

export const t = getTranslations(LANGUAGE);
