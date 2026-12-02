import { z } from 'zod';

/*
 * プラグインの設定情報
 *
 * z.mergeを使ってバージョン間の差分を表現することもできるが、型推論が複雑になるため、重複して許容して定義する
 */

const PluginConditionV1Schema = z.object({
  viewId: z.string(),
  viewDisplayingFields: z.array(z.string()),
  enableCSVExport: z.boolean(),
  editable: z.boolean(),
  deletable: z.boolean().optional(),
  sortable: z.boolean(),
  paginationChunk: z.number().optional(),
  enablesPaginationChunkControl: z.boolean().optional(),
  ignoresLetterCase: z.boolean().optional(),
  ignoresKatakana: z.boolean().optional(),
  ignoresZenkakuEisuji: z.boolean().optional(),
  ignoresHankakuKatakana: z.boolean().optional(),
  disableCursorAPI: z.boolean().optional(),
  openDetailInNewTab: z.boolean().optional(),
});
const PluginConfigV1Schema = z.object({
  version: z.literal(1),
  conditions: z.array(PluginConditionV1Schema),
});

const PluginConditionV2Schema = z.object({
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      fieldCode: z.string(),
      width: z.number(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
});
const PluginConfigV2Schema = z.object({
  version: z.literal(2),
  conditions: z.array(PluginConditionV2Schema),
});

const PluginConditionV3Schema = z.object({
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      fieldCode: z.string(),
      width: z.number(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
});
const PluginConfigV3Schema = z.object({
  version: z.literal(3),
  conditions: z.array(PluginConditionV3Schema),
});

/**
 * バージョン4
 *
 * 編集、削除権限の設定を追加
 */
const PluginConditionV4Schema = z.object({
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      fieldCode: z.string(),
      width: z.number(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
});
const PluginConfigV4Schema = z.object({
  version: z.literal(4),
  conditions: z.array(PluginConditionV4Schema),
});

/**
 * バージョン5
 *
 * - ビューのフィールド設定に編集可否を制御するフラグを追加
 */
const PluginConditionV5Schema = z.object({
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
});
const PluginConfigV5Schema = z.object({
  version: z.literal(5),
  conditions: z.array(PluginConditionV5Schema),
});

/**
 * バージョン6
 *
 * - 一覧のソート条件を反映するかどうかのフラグを追加
 */
const PluginConditionV6Schema = z.object({
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
});
const PluginConfigV6Schema = z.object({
  version: z.literal(6),
  conditions: z.array(PluginConditionV6Schema),
});

/**
 * バージョン7
 *
 * - ビュータイプの設定を追加
 * - ビュータイプのコントロールの表示非表示を追加
 */
const PluginConditionV7Schema = z.object({
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
});
const PluginConfigV7Schema = z.object({
  version: z.literal(7),
  conditions: z.array(PluginConditionV7Schema),
});

/**
 * バージョン8
 *
 * - IDを追加
 * - viewFieldsにIDを追加
 */
const PluginConditionV8Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
});
const PluginConfigV8Schema = z.object({
  version: z.literal(8),
  conditions: z.array(PluginConditionV8Schema),
});

/**
 * バージョン9
 *
 * - joinConditionsを追加
 * - viewFieldsにjoinConditionIdを追加
 */
const PluginConditionV9Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV9Schema = z.object({
  version: z.literal(9),
  conditions: z.array(PluginConditionV9Schema),
});

/**
 * バージョン10
 *
 * - viewFieldsにdisplayNameとnowrapを追加
 */
const PluginConditionV10Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV10Schema = z.object({
  version: z.literal(10),
  conditions: z.array(PluginConditionV10Schema),
});

/** セルの条件付き書式の設定情報 */
const CellFormatConditionSchema = z.object({
  fieldCode: z.string(),
  condition: z.array(
    z.object({
      type: z.enum([
        'always',
        'empty',
        'full',
        'greater',
        'less',
        'equal',
        'notEqual',
        'includes',
        'notIncludes',
      ]),
      valueType: z.enum(['value', 'field']),
      valueFieldCode: z.string().optional(),
      value: z.string().optional(),
      backgroundColor: z.string(),
      foregroundColor: z.string(),
    })
  ),
});

/** 条件付き書式のルール（conditionレベル、v16） */
const FormatRuleV16Schema = z.object({
  /** ルールID */
  id: z.string(),
  /** 評価対象のフィールドコード */
  fieldCode: z.string(),
  /** 条件タイプ */
  conditionType: z.enum([
    'always',
    'empty',
    'full',
    'greater',
    'less',
    'equal',
    'notEqual',
    'includes',
    'notIncludes',
  ]),
  /** 比較値（greater, less, equal, notEqual, includes, notIncludes で使用） */
  conditionValue: z.string(),
  /** 書式の適用対象 */
  targetType: z.enum(['row', 'cell']),
  /** 適用対象がcellの場合、色を付けるフィールドコード */
  targetFieldCode: z.string(),
  /** 背景色（hex, 例: '#ff0000'、空文字の場合は適用しない） */
  backgroundColor: z.string(),
  /** 文字色（hex, 例: '#333333'、空文字の場合は適用しない） */
  fontColor: z.string(),
});

/** 条件付き書式のルール（conditionレベル、v17〜） */
const FormatRuleSchema = z.object({
  /** ルールID */
  id: z.string(),
  /** 評価対象のフィールドコード */
  fieldCode: z.string(),
  /** 条件タイプ */
  conditionType: z.enum([
    'always',
    'empty',
    'full',
    'greaterOrEqual',
    'greater',
    'lessOrEqual',
    'less',
    'equal',
    'notEqual',
    'includes',
    'notIncludes',
    'dateEqual',
    'dateNotEqual',
    'dateBefore',
    'dateBeforeOrEqual',
    'dateAfter',
    'dateAfterOrEqual',
    'selectIncludes',
    'selectNotIncludes',
  ]),
  /** 比較値（greaterOrEqual, greater, lessOrEqual, less, equal, notEqual, includes, notIncludes で使用） */
  conditionValue: z.string(),
  /** 日付条件の値タイプ: fixed=固定日付, relative=今日からの相対日数, preset=プリセット */
  dateValueType: z.enum(['fixed', 'relative', 'preset']),
  /** 日付条件: 固定日付の値（ISO形式: YYYY-MM-DD） */
  dateValue: z.string(),
  /** 日付条件: 相対日数の値（例: 7, -3） */
  dateRelativeValue: z.string(),
  /** 日付条件: 相対日数の単位 */
  dateRelativeUnit: z.enum(['day', 'month', 'year']),
  /** 日付条件: プリセットの値 */
  datePreset: z.enum([
    'today',
    'yesterday',
    'tomorrow',
    'lastWeek',
    'thisWeek',
    'nextWeek',
    'lastMonth',
    'thisMonth',
    'nextMonth',
    'lastYear',
    'thisYear',
    'nextYear',
  ]),
  /** 書式の適用対象 */
  targetType: z.enum(['row', 'cell']),
  /** 適用対象がcellの場合、色を付けるフィールドコード */
  targetFieldCode: z.string(),
  /** 背景色（hex, 例: '#ff0000'、空文字の場合は適用しない） */
  backgroundColor: z.string(),
  /** 文字色（hex, 例: '#333333'、空文字の場合は適用しない） */
  fontColor: z.string(),
});

/**
 * バージョン11
 *
 * - viewFieldsにisMiniGraphEnabled, miniGraphType, miniGraphValueFieldCode, miniGraphLabelFieldCodeを追加
 *    - miniGraphTypeはbar, pieのいずれか
 *    - miniGraphValueFieldCodeはグラフの値として使用するフィールドコード
 *    - miniGraphLabelFieldCodeはグラフのラベルとして使用するフィールドコード
 *
 * - viewFieldsにisFormatConditionEnabled, formatConditionsを追加
 *    - isFormatConditionEnabledはセルの条件付き書式を有効にするかどうか
 *    - formatConditionsはセルの条件付き書式の設定情報
 */
const PluginConditionV11Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV11Schema = z.object({
  version: z.literal(11),
  conditions: z.array(PluginConditionV11Schema),
});

/**
 * バージョン12
 *
 * - isViewFieldsControlEnabledを追加
 *    - 画面上で表示フィールドの追加・削除を可能にするかどうかのフラグ
 *    - trueの場合、画面上に「表示フィールド設定」ボタンを表示し、ユーザーが表示フィールドを動的に変更できる
 *    - trueの場合、isAllFieldsSearchEnabledと同様に全フィールドを取得
 * - viewFieldsにmaxHeightを追加
 *    - maxHeightはセルの最大高さ(px)。nullの場合は高さ制限なし
 *    - 値が設定されている場合、overflow-y: autoで縦方向のスクロールバーを表示
 * - isAllFieldsSearchEnabledを追加
 *    - すべてのフィールドを検索対象とするかどうかのフラグ
 *    - trueの場合、レコード取得時にすべてのフィールドを取得し、検索対象とする
 *    - falseの場合(デフォルト)、表示フィールドとフィルターフィールドのみ取得(従来の動作)
 */
const PluginConditionV12Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      maxHeight: z.number().nullable(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 画面上で表示フィールドの追加・削除を可能にするかどうか */
  isViewFieldsControlEnabled: z.boolean(),
  /** すべてのフィールドを検索対象とするかどうか */
  isAllFieldsSearchEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV12Schema = z.object({
  version: z.literal(12),
  conditions: z.array(PluginConditionV12Schema),
});

/**
 * バージョン13
 *
 * - isBulkUpdateEnabledを追加
 *    - レコードの一括更新機能を有効にするかどうかのフラグ
 *    - trueの場合、画面上に「一括更新」ボタンを表示し、フィルターされたレコードを一括で更新できる
 */
const PluginConditionV13Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      maxHeight: z.number().nullable(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isBulkUpdateEnabled: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 画面上で表示フィールドの追加・削除を可能にするかどうか */
  isViewFieldsControlEnabled: z.boolean(),
  /** すべてのフィールドを検索対象とするかどうか */
  isAllFieldsSearchEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV13Schema = z.object({
  version: z.literal(13),
  conditions: z.array(PluginConditionV13Schema),
});

/**
 * バージョン14
 *
 * - 一括更新の権限設定を追加
 *    - isBulkUpdaterControlEnabled: 一括更新できるユーザーを制限するかどうか
 *    - bulkUpdaters: 一括更新を許可するユーザー・グループ・組織のリスト
 */
const PluginConditionV14Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      maxHeight: z.number().nullable(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvDownloadButtonHidden: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isBulkUpdateEnabled: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  /** 一括更新できるユーザーを制限するかどうか */
  isBulkUpdaterControlEnabled: z.boolean(),
  /** 一括更新を許可するユーザー・グループ・組織のリスト */
  bulkUpdaters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 画面上で表示フィールドの追加・削除を可能にするかどうか */
  isViewFieldsControlEnabled: z.boolean(),
  /** すべてのフィールドを検索対象とするかどうか */
  isAllFieldsSearchEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV14Schema = z.object({
  version: z.literal(14),
  conditions: z.array(PluginConditionV14Schema),
});

/**
 * バージョン15
 *
 * - CSVエクスポート機能のフラグをインバート (isCsvDownloadButtonHidden -> isCsvExportEnabled)
 */
const PluginConditionV15Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      maxHeight: z.number().nullable(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvExportEnabled: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isBulkUpdateEnabled: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  /** 一括更新できるユーザーを制限するかどうか */
  isBulkUpdaterControlEnabled: z.boolean(),
  /** 一括更新を許可するユーザー・グループ・組織のリスト */
  bulkUpdaters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 画面上で表示フィールドの追加・削除を可能にするかどうか */
  isViewFieldsControlEnabled: z.boolean(),
  /** すべてのフィールドを検索対象とするかどうか */
  isAllFieldsSearchEnabled: z.boolean(),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV15Schema = z.object({
  version: z.literal(15),
  conditions: z.array(PluginConditionV15Schema),
});

/**
 * バージョン16
 *
 * - frozenFieldCountを追加
 *    - 左端から固定する表示フィールドの列数(0 = 固定なし)
 *    - 横スクロール時に指定した数のフィールド列(+詳細リンク列)が固定表示される
 * - formatRulesを追加
 *    - 条件付き書式のルール配列
 *    - 各ルールでフィールド値に対する条件を評価し、行または特定セルに背景色・文字色を適用
 */
const PluginConditionV16Schema = z.object({
  id: z.string(),
  viewId: z.string(),
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      maxHeight: z.number().nullable(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  extractedInputs: z.array(
    z.object({
      type: z.union([
        z.literal('text'),
        z.literal('date'),
        z.literal('month'),
        z.literal('year'),
        z.literal('autocomplete'),
        z.literal('multi-select'),
      ]),
      fieldCode: z.string(),
    })
  ),
  isCsvExportEnabled: z.boolean(),
  isEditable: z.boolean(),
  isDeletable: z.boolean(),
  isBulkUpdateEnabled: z.boolean(),
  isSortable: z.boolean(),
  paginationChunk: z.number(),
  isPaginationChunkControlShown: z.boolean(),
  isCaseSensitive: z.boolean(),
  isKatakanaSensitive: z.boolean(),
  isZenkakuEisujiSensitive: z.boolean(),
  isHankakuKatakanaSensitive: z.boolean(),
  isCursorAPIEnabled: z.boolean(),
  isOpenInNewTab: z.boolean(),
  isEditorControlEnabled: z.boolean(),
  editors: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isDeleterControlEnabled: z.boolean(),
  deleters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  /** 一括更新できるユーザーを制限するかどうか */
  isBulkUpdaterControlEnabled: z.boolean(),
  /** 一括更新を許可するユーザー・グループ・組織のリスト */
  bulkUpdaters: z.array(
    z.object({
      type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
      code: z.string(),
    })
  ),
  isViewSortConditionEnabled: z.boolean(),
  viewType: z.union([z.literal('table'), z.literal('card')]),
  isViewTypeControlEnabled: z.boolean(),
  /** 画面上で表示フィールドの追加・削除を可能にするかどうか */
  isViewFieldsControlEnabled: z.boolean(),
  /** すべてのフィールドを検索対象とするかどうか */
  isAllFieldsSearchEnabled: z.boolean(),
  /** 左端から固定する表示フィールドの列数(0 = 固定なし) */
  frozenFieldCount: z.number(),
  /** 条件付き書式のルール */
  formatRules: z.array(FormatRuleV16Schema),
  /** 他アプリとの結合設定 */
  joinConditions: z.array(
    z.object({
      /** 設定ID */
      id: z.string(),
      /** プラグインを設定しているアプリのキーとなるフィールド */
      srcKeyFieldCode: z.string(),
      /** 結合先アプリのアプリID */
      dstAppId: z.string(),
      /** 結合先アプリのスペースID */
      dstSpaceId: z.string().nullable(),
      /** 結合先アプリのゲストスペースかどうか */
      isDstAppGuestSpace: z.boolean(),
      /** 結合先アプリのキーとなるフィールド */
      dstKeyFieldCode: z.string(),
    })
  ),
});
const PluginConfigV16Schema = z.object({
  version: z.literal(16),
  conditions: z.array(PluginConditionV16Schema),
});

/**
 * バージョン17
 *
 * - formatRulesに日付条件を追加
 *    - conditionTypeに dateEqual, dateNotEqual, dateBefore, dateBeforeOrEqual, dateAfter, dateAfterOrEqual を追加
 *    - dateValueType: 日付条件の値タイプ（fixed=固定日付, relative=相対日数, preset=プリセット）
 *    - dateValue: 固定日付の値（YYYY-MM-DD形式）
 *    - dateRelativeValue: 相対日数の値
 *    - dateRelativeUnit: 相対日数の単位（day, month, year）
 *    - datePreset: プリセット値（today, yesterday, tomorrow, etc.）
 */
const PluginConditionV17Schema = PluginConditionV16Schema.extend({
  formatRules: z.array(FormatRuleSchema),
});
const PluginConfigV17Schema = z.object({
  version: z.literal(17),
  conditions: z.array(PluginConditionV17Schema),
});

/**
 * バージョン18
 *
 * - formatRules の条件部分を condition サブオブジェクト（Discriminated Union）に分離
 *   - conditionType に基づき、必要なプロパティのみを保持する構造に変更
 *   - NoValueCondition: always, empty, full （追加プロパティなし）
 *   - GeneralValueCondition: equal, notEqual, greaterOrEqual, greater, lessOrEqual, less, includes, notIncludes （conditionValue）
 *   - DateValueCondition: dateEqual 等 （dateValueType, dateValue, dateRelativeValue, dateRelativeUnit, datePreset）
 *   - SelectValueCondition: selectIncludes, selectNotIncludes （conditionValue）
 */
const NoValueConditionSchema = z.object({
  conditionType: z.enum(['always', 'empty', 'full']),
});

const GeneralValueConditionSchema = z.object({
  conditionType: z.enum([
    'equal',
    'notEqual',
    'greaterOrEqual',
    'greater',
    'lessOrEqual',
    'less',
    'includes',
    'notIncludes',
  ]),
  conditionValue: z.string(),
});

const DateValueConditionSchema = z.object({
  conditionType: z.enum([
    'dateEqual',
    'dateNotEqual',
    'dateBefore',
    'dateBeforeOrEqual',
    'dateAfter',
    'dateAfterOrEqual',
  ]),
  dateValueType: z.enum(['fixed', 'relative', 'preset']),
  dateValue: z.string(),
  dateRelativeValue: z.string(),
  dateRelativeUnit: z.enum(['day', 'month', 'year']),
  datePreset: z.enum([
    'today',
    'yesterday',
    'tomorrow',
    'lastWeek',
    'thisWeek',
    'nextWeek',
    'lastMonth',
    'thisMonth',
    'nextMonth',
    'lastYear',
    'thisYear',
    'nextYear',
  ]),
});

const SelectValueConditionSchema = z.object({
  conditionType: z.enum(['selectIncludes', 'selectNotIncludes']),
  conditionValue: z.string(),
});

const FormatRuleConditionSchema = z.union([
  DateValueConditionSchema,
  GeneralValueConditionSchema,
  SelectValueConditionSchema,
  NoValueConditionSchema,
]);

const FormatRuleV18Schema = z.object({
  /** ルールID */
  id: z.string(),
  /** 評価対象のフィールドコード */
  fieldCode: z.string(),
  /** 条件（Discriminated Union） */
  condition: FormatRuleConditionSchema,
  /** 書式の適用対象 */
  targetType: z.enum(['row', 'cell']),
  /** 適用対象がcellの場合、色を付けるフィールドコード */
  targetFieldCode: z.string(),
  /** 背景色（hex, 例: '#ff0000'、空文字の場合は適用しない） */
  backgroundColor: z.string(),
  /** 文字色（hex, 例: '#333333'、空文字の場合は適用しない） */
  fontColor: z.string(),
});

const PluginConditionV18Schema = PluginConditionV17Schema.omit({ formatRules: true }).extend({
  /** 条件付き書式のルール */
  formatRules: z.array(FormatRuleV18Schema),
});
const PluginConfigV18Schema = z.object({
  version: z.literal(18),
  conditions: z.array(PluginConditionV18Schema),
});

/**
 * バージョン19
 *
 * - viewFieldsにisEditOnlyを追加
 *   - trueの場合、このフィールドは一覧に表示されず、編集画面にのみ表示される
 * - isCsvDownloaderControlEnabled / csvDownloaders を追加
 *   - CSVダウンロードできるユーザーを制限する機能
 */
const PluginConditionV19Schema = PluginConditionV18Schema.omit({ viewFields: true }).extend({
  viewFields: z.array(
    z.object({
      id: z.string(),
      fieldCode: z.string(),
      width: z.number(),
      isEditable: z.boolean(),
      /** trueの場合、一覧に表示されず編集画面にのみ表示される */
      isEditOnly: z.boolean(),
      joinConditionId: z.string().nullable(),
      displayName: z.string().nullable(),
      nowrap: z.boolean(),
      maxHeight: z.number().nullable(),
      isMiniGraphEnabled: z.boolean().optional(),
      miniGraphType: z.enum(['bar', 'stackedBar', 'pie']).optional(),
      miniGraphValueFieldCode: z.string().optional(),
      miniGraphLabelFieldCode: z.string().optional(),
      isFormatConditionEnabled: z.boolean().optional(),
      formatConditions: z.array(CellFormatConditionSchema).optional(),
    })
  ),
  /** trueの場合、セルのダブルクリックでインライン編集が可能になる */
  isInlineCellEditingEnabled: z.boolean().default(true),
  /** CSVダウンロードできるユーザーを制限するかどうか */
  isCsvDownloaderControlEnabled: z.boolean().default(false),
  /** CSVダウンロードを許可するユーザー・グループ・組織のリスト */
  csvDownloaders: z
    .array(
      z.object({
        type: z.union([z.literal('user'), z.literal('group'), z.literal('organization')]),
        code: z.string(),
      })
    )
    .default([{ type: 'user', code: '' }]),
});
const PluginConfigV19Schema = z.object({
  version: z.literal(19),
  conditions: z.array(PluginConditionV19Schema),
});

/**
 * バージョン20
 *
 * - isHebonSensitive を追加
 *   - trueの場合、絞り込みの際にアルファベット（ローマ字）とかな（ひらがな・カタカナ）を区別する
 *   - falseの場合、ヘボン式ローマ字とかなを同一視してあいまい検索する（既定）
 */
const PluginConditionV20Schema = PluginConditionV19Schema.extend({
  /** trueの場合、絞り込み時にアルファベット（ローマ字）とかなを区別する */
  isHebonSensitive: z.boolean().default(false),
});
const PluginConfigV20Schema = z.object({
  version: z.literal(20),
  conditions: z.array(PluginConditionV20Schema),
});

/**
 * バージョン21
 *
 * - editMode を追加
 *   - 'simple': 現行のプラグイン独自編集フォームをサイドバーで表示する
 *   - 'detail': iframe で対象レコードの編集画面を表示する
 */
const PluginConditionV21Schema = PluginConditionV20Schema.extend({
  /** レコード編集ボタン押下時に表示する編集フォームの種類 */
  editMode: z.enum(['simple', 'detail']).default('simple'),
});
const PluginConfigV21Schema = z.object({
  version: z.literal(21),
  conditions: z.array(PluginConditionV21Schema),
});

/**
 * バージョン22
 *
 * - isRecordCreateReplaced を追加
 *   - true の場合、kintone標準の新規レコード追加ボタンを非表示にし、
 *     プラグイン独自のボタンに置き換える。クリックすると iframe で新規作成画面を表示する。
 */
const PluginConditionV22Schema = PluginConditionV21Schema.extend({
  /** trueの場合、kintone標準の新規レコード追加ボタンをプラグイン独自のものに置き換える */
  isRecordCreateReplaced: z.boolean().default(false),
});
const PluginConfigV22Schema = z.object({
  version: z.literal(22),
  conditions: z.array(PluginConditionV22Schema),
});

/** テーブルの余白レイアウト */
const TableDensitySchema = z.enum(['default', 'compact']);

/**
 * バージョン23
 *
 * - defaultTableDensity を追加
 *   - テーブルの既定の余白レイアウトを指定する
 * - isTableDensityControlShown を追加
 *   - true の場合、一覧上にテーブル余白を切り替えるボタンを表示する
 */
const PluginConditionV23Schema = PluginConditionV22Schema.extend({
  /** テーブルの既定の余白レイアウト */
  defaultTableDensity: TableDensitySchema.default('default'),
  /** trueの場合、一覧上にテーブル余白の切り替えボタンを表示する */
  isTableDensityControlShown: z.boolean().default(false),
});
const PluginConfigV23Schema = z.object({
  version: z.literal(23),
  conditions: z.array(PluginConditionV23Schema),
});

/**
 * バージョン24
 *
 * - extractedInputs（追加の検索フォーム）に初期値の設定を追加
 *   - defaultValueType: 初期値の種類
 *     - 'none'    : 初期値なし（既定。従来の動作）
 *     - 'static'  : 固定値を初期値とする
 *     - 'relative': 現在日時からの相対値を初期値とする（date/month/year のみ有効）
 *   - defaultStaticValue : 固定値の初期値（text/autocomplete/date/month/year 用）
 *   - defaultStaticValues: 固定値の初期値（multi-select 用）
 *   - defaultRelativeAmount: 相対値のオフセット量（例: -1 で先月・前日・前年）
 *   - defaultRelativeUnit  : 相対値のオフセット単位（day/month/year）
 */
const ExtractedInputV24Schema = z.object({
  type: z.union([
    z.literal('text'),
    z.literal('date'),
    z.literal('month'),
    z.literal('year'),
    z.literal('autocomplete'),
    z.literal('multi-select'),
  ]),
  fieldCode: z.string(),
  /** 初期値の種類 */
  defaultValueType: z.enum(['none', 'static', 'relative']).default('none'),
  /** 固定値の初期値（text/autocomplete/date/month/year 用） */
  defaultStaticValue: z.string().default(''),
  /** 固定値の初期値（multi-select 用） */
  defaultStaticValues: z.array(z.string()).default([]),
  /** 相対値のオフセット量（例: -1 で先月・前日・前年、0 で当月・当日・当年） */
  defaultRelativeAmount: z.number().default(0),
  /** 相対値のオフセット単位 */
  defaultRelativeUnit: z.enum(['day', 'month', 'year']).default('month'),
});

const PluginConditionV24Schema = PluginConditionV23Schema.omit({ extractedInputs: true }).extend({
  extractedInputs: z.array(ExtractedInputV24Schema),
});
const PluginConfigV24Schema = z.object({
  version: z.literal(24),
  conditions: z.array(PluginConditionV24Schema),
});

/**
 * バージョン25
 *
 * - isRecordCacheEnabled を追加
 *   - true の場合、自アプリのレコード一覧をIndexedDBに永続化し、次回表示時に
 *     即時表示した上で裏で差分同期する(SWR)。API呼び出し回数と初期表示速度を改善する。
 *     既定値はfalse(オプトイン)。
 */
const PluginConditionV25Schema = PluginConditionV24Schema.extend({
  /** trueの場合、自アプリのレコード一覧をIndexedDBにキャッシュする */
  isRecordCacheEnabled: z.boolean().default(false),
});
const PluginConfigV25Schema = z.object({
  version: z.literal(25),
  conditions: z.array(PluginConditionV25Schema),
});

/**
 * バージョン26
 *
 * - extractedInputs（追加の検索フォーム）に joinConditionId を追加
 *   - null の場合は自アプリのフィールドを検索対象とする（既定。従来の動作）
 *   - 結合設定のIDが設定されている場合、その結合設定で追加した結合先アプリの
 *     フィールドを検索対象とする
 */
const ExtractedInputV26Schema = ExtractedInputV24Schema.extend({
  /** 検索対象フィールドが属する結合設定のID（自アプリのフィールドの場合はnull） */
  joinConditionId: z.string().nullable().default(null),
});

const PluginConditionV26Schema = PluginConditionV25Schema.omit({ extractedInputs: true }).extend({
  extractedInputs: z.array(ExtractedInputV26Schema),
});
const PluginConfigV26Schema = z.object({
  version: z.literal(26),
  conditions: z.array(PluginConditionV26Schema),
});

/**
 * バージョン27
 *
 * - isHiddenUntilSearched を追加
 *   - true の場合、検索条件（クイック検索・追加の検索フォーム）が入力されるまで一覧にレコードを表示しない
 *   - レコードの取得は従来どおり裏で進めるため、入力した時点で即座に検索結果を表示できる
 */
const PluginConditionV27Schema = PluginConditionV26Schema.extend({
  /** trueの場合、検索条件が入力されるまで一覧にレコードを表示しない */
  isHiddenUntilSearched: z.boolean().default(false),
});
const PluginConfigV27Schema = z.object({
  version: z.literal(27),
  conditions: z.array(PluginConditionV27Schema),
});

/**
 * バージョン28
 *
 * - joinConditions に isMultipleRowsEnabled を追加
 *   - false（既定）: 結合キーに一致した先頭 1 件のみ結合する（従来の 1:1 動作）
 *   - true: 結合キーに一致した全レコードをサブテーブル行展開と同様に複数行へ展開表示する（1:n）
 */
const JoinConditionV28Schema = z.object({
  /** 設定ID */
  id: z.string(),
  /** プラグインを設定しているアプリのキーとなるフィールド */
  srcKeyFieldCode: z.string(),
  /** 結合先アプリのアプリID */
  dstAppId: z.string(),
  /** 結合先アプリのスペースID */
  dstSpaceId: z.string().nullable(),
  /** 結合先アプリのゲストスペースかどうか */
  isDstAppGuestSpace: z.boolean(),
  /** 結合先アプリのキーとなるフィールド */
  dstKeyFieldCode: z.string(),
  /** trueの場合、一致した複数レコードを複数行に展開表示する（1:n） */
  isMultipleRowsEnabled: z.boolean().default(false),
});

const PluginConditionV28Schema = PluginConditionV27Schema.omit({ joinConditions: true }).extend({
  joinConditions: z.array(JoinConditionV28Schema),
});
const PluginConfigV28Schema = z.object({
  version: z.literal(28),
  conditions: z.array(PluginConditionV28Schema),
});

export const AnyPluginConfigSchema = z.discriminatedUnion('version', [
  PluginConfigV1Schema,
  PluginConfigV2Schema,
  PluginConfigV3Schema,
  PluginConfigV4Schema,
  PluginConfigV5Schema,
  PluginConfigV6Schema,
  PluginConfigV7Schema,
  PluginConfigV8Schema,
  PluginConfigV9Schema,
  PluginConfigV10Schema,
  PluginConfigV11Schema,
  PluginConfigV12Schema,
  PluginConfigV13Schema,
  PluginConfigV14Schema,
  PluginConfigV15Schema,
  PluginConfigV16Schema,
  PluginConfigV17Schema,
  PluginConfigV18Schema,
  PluginConfigV19Schema,
  PluginConfigV20Schema,
  PluginConfigV21Schema,
  PluginConfigV22Schema,
  PluginConfigV23Schema,
  PluginConfigV24Schema,
  PluginConfigV25Schema,
  PluginConfigV26Schema,
  PluginConfigV27Schema,
  PluginConfigV28Schema,
]);

const LatestPluginConfigSchema = PluginConfigV28Schema;

export const LatestPluginConditionSchema = LatestPluginConfigSchema.shape.conditions.element;

/** 🔌 過去全てのバージョンを含むプラグインの設定情報 */
export type AnyPluginConfig = z.infer<typeof AnyPluginConfigSchema>;

/** 🔌 プラグインがアプリ単位で保存する設定情報 */
export type PluginConfig = z.infer<typeof LatestPluginConfigSchema>;

/** 🔌 プラグインの詳細設定 */
export type PluginCondition = PluginConfig['conditions'][number];

/** 🔌 選択できる一覧の種類 */
export type PluginViewType = PluginCondition['viewType'];

/** 🔌 選択できるテーブル余白レイアウト */
export type PluginTableDensity = PluginCondition['defaultTableDensity'];

/** 🔌 プラグインの一覧に表示するフィールド情報 */
export type PluginViewField = PluginCondition['viewFields'][number];

/** 🔌 他アプリとの結合設定 */
export type PluginJoinCondition = PluginCondition['joinConditions'][number];

/** 🔌 検索用に切り出すフィールド情報 */
export type PluginExtractedInput = PluginCondition['extractedInputs'][number];

/** 🔌 検索用に切り出すフィールドのタイプ */
export type PluginExtractedInputType = PluginExtractedInput['type'];

/** 🔌 検索用に切り出されたフィールドの検索値 */
export type PluginExtractedSearchCondition = PluginExtractedInput & { value: string | string[] };

/** 🔌 条件付き書式のルール */
export type PluginFormatRule = PluginCondition['formatRules'][number];
