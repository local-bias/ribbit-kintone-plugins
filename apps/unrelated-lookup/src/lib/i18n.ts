import { createTheme, type Theme } from '@mui/material';
import { enUS, esES, jaJP, zhCN } from '@mui/material/locale';
import { withShadowDomMuiThemeOptions } from '@repo/ui';
import { LANGUAGE } from './global';

export const ui = {
  ja: {
    'common.cancel': 'キャンセル',
    'common.clear': 'クリア',
    'common.get': '取得',

    'condition.equal': '=（等しい）',
    'condition.notEqual': '≠ （等しくない）',
    'condition.greater': '> （次より大きい）',
    'condition.greaterOrEqual': '≧ （次以上）',
    'condition.less': '< （次より小さい）',
    'condition.lessOrEqual': '≦ （次以下）',
    'condition.includes': '次を含むとき',
    'condition.notIncludes': '次を含まないとき',
    'condition.dateEqual': '=（等しい）',
    'condition.dateNotEqual': '≠ （等しくない）',
    'condition.dateBefore': '< （より前）',
    'condition.dateBeforeOrEqual': '≦ （以前）',
    'condition.dateAfter': '> （より後）',
    'condition.dateAfterOrEqual': '≧ （以降）',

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
    'config.condition.queryBuilder.field': 'フィールド',
    'config.condition.queryBuilder.operator': '演算子',
    'config.condition.queryBuilder.value': '値',
    'config.condition.queryBuilder.addCondition': '条件を追加',
    'config.condition.queryBuilder.deleteCondition': '条件を削除',
    'config.condition.queryBuilder.noConditions':
      '条件が設定されていません。条件を追加すると、対象のレコードを絞り込むことができます。',
    'config.condition.queryBuilder.switchToRaw': 'クエリを直接入力する',
    'config.condition.queryBuilder.switchToBuilder': '条件入力フォームに切り替える',
    'config.condition.queryBuilder.rawLabel': 'クエリ',
    'config.condition.queryBuilder.addGroup': '条件グループを追加',
    'config.condition.queryBuilder.deleteGroup': 'グループを削除',
    'config.condition.queryBuilder.groupJoin': 'グループ内の結合',
    'config.condition.queryBuilder.groupsJoin': 'グループ間の結合',
    'config.condition.queryBuilder.addValue': '追加',
    'config.condition.queryBuilder.inPlaceholder': '値を入力してEnterで追加',
    'config.condition.dstQuery.builderDescription':
      '更新先アプリのフィールドを選択して、更新先レコードの絞り込み条件を設定してください',

    'desktop.lookupDialog.empty.title': '条件に一致するレコードが見つかりませんでした。',
    'desktop.lookupDialog.empty.description.1': '左上の検索フィールドの値をご確認ください。',
    'desktop.lookupDialog.empty.description.2':
      '検索はプラグインに設定した表示フィールドに対してのみ実行されています。',
    'desktop.lookupDialog.searchInput.label': 'レコードを検索',
    'desktop.lookupDialog.dynamicCondition.label': '{0} に「{1}」を{2}',
    'desktop.lookupDialog.dynamicCondition.label.equal': '{0} が「{1}」と等しい',
    'desktop.lookupDialog.dynamicCondition.label.notEqual': '{0} が「{1}」と等しくない',
    'desktop.lookupDialog.dynamicCondition.label.include': '{0} が「{1}」を含む',
    'desktop.lookupDialog.dynamicCondition.label.exclude': '{0} が「{1}」を含まない',
    'desktop.lookupDialog.dynamicCondition.label.greater': '{0} が「{1}」より大きい',
    'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual': '{0} が「{1}」以上',
    'desktop.lookupDialog.dynamicCondition.label.less': '{0} が「{1}」より小さい',
    'desktop.lookupDialog.dynamicCondition.label.lessOrEqual': '{0} が「{1}」以下',
    'desktop.lookupDialog.dynamicCondition.label.dateBefore': '{0} が「{1}」より前',
    'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual': '{0} が「{1}」以前',
    'desktop.lookupDialog.dynamicCondition.label.dateAfter': '{0} が「{1}」より後',
    'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual': '{0} が「{1}」以降',

    'desktop.toast.action.undo': '元に戻す',
    'desktop.toast.success.undo': 'ルックアップを元に戻しました',
    'desktop.toast.success.clear': '参照先フィールドをクリアしました',
    'desktop.toast.error.missingRowNumberInSubtableMode':
      'サブテーブルモードで行番号が指定されていません',
    'desktop.toast.error.unknown': 'ルックアップ時にエラーが発生しました',

    'desktop.error.dstFieldNotFound': 'ルックアップ先のフィールドが見つかりません',
    'desktop.error.srcFieldNotFound':
      'ルックアップの参照元フィールドが存在しません。プラグインの設定を確認してください。',
    'desktop.error.dstSubtableFieldNotFound':
      'ルックアップフィールドを設置するサブテーブルが見つかりません。プラグインの設定を確認してください。',
    'desktop.error.dstSubtableRowNotFound': 'ルックアップ先のサブテーブル行が見つかりません',
    'desktop.error.multipleSrcRecordsFound':
      '入力された値に一致するレコードが複数見つかりました。取得ボタンを押して選択してください',
    'desktop.error.invalidLicense': 'ライセンスが無効です',
    'desktop.error.srcRecordNotFound': '入力された値に一致するレコードが見つかりませんでした',
    'desktop.fieldError.buttonNotPressedError':
      '「取得」を押し、参照先からデータを取得してください。',
    'desktop.fieldError.unknownError': '入力値に誤りがあります',
    'desktop.fieldError.invalidFieldType': '自動入力されるフィールドを更新することはできません',
    'desktop.fieldError.invalidNumber':
      '参照元の値が数値ではないため、コピーは実行されませんでした',
    'desktop.fieldError.invalidDate':
      '参照元のフォーマットが適切でないため、コピーは実行されませんでした',
    'desktop.fieldError.invalidOption':
      '参照元の値が選択肢に含まれていないため、コピーは実行されませんでした',
    'desktop.eventError.lookupFailed': '{0}のルックアップを実行しましたが、{1}',
    'desktop.eventError.lookupFailedUnknown':
      '{0}のルックアップを実行しましたが、正しく取得することができませんでした。入力値に誤りがないか確認してください。',
  },
  en: {
    'common.cancel': 'Cancel',
    'common.clear': 'Clear',
    'common.get': 'Get',

    'desktop.lookupDialog.empty.title': 'No records matching the criteria were found.',
    'desktop.lookupDialog.empty.description.1':
      'Please check the value in the search field at the top left.',
    'desktop.lookupDialog.empty.description.2':
      'The search is only performed on the display fields set in the plugin.',
    'desktop.lookupDialog.searchInput.label': 'Search records',
    'desktop.lookupDialog.dynamicCondition.label': '{0} {2} "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.equal': '{0} equals "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.notEqual': '{0} does not equal "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.include': '{0} includes "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.exclude': '{0} does not include "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.greater': '{0} is greater than "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual':
      '{0} is greater than or equal to "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.less': '{0} is less than "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.lessOrEqual': '{0} is less than or equal to "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateBefore': '{0} is before "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual': '{0} is on or before "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateAfter': '{0} is after "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual': '{0} is on or after "{1}"',

    'desktop.toast.action.undo': 'Undo',
    'desktop.toast.success.undo': 'Lookup has been undone',
    'desktop.toast.success.clear': 'Reference field has been cleared',
    'desktop.toast.error.missingRowNumberInSubtableMode':
      'Row number is not specified in subtable mode',
    'desktop.toast.error.unknown': 'An error occurred during lookup',

    'desktop.error.dstFieldNotFound': 'Destination field for lookup not found',
    'desktop.error.srcFieldNotFound':
      'Source field for lookup does not exist. Please check the plugin settings.',
    'desktop.error.dstSubtableFieldNotFound':
      'Subtable to place the lookup field not found. Please check the plugin settings.',
    'desktop.error.dstSubtableRowNotFound': 'Destination subtable row for lookup not found',
    'desktop.error.multipleSrcRecordsFound':
      'Multiple records matching the entered value were found. Please press the get button to select.',
    'desktop.error.invalidLicense': 'License is invalid',
    'desktop.error.srcRecordNotFound': 'No records matching the entered value were found',
    'desktop.fieldError.buttonNotPressedError':
      'Please press "Get" to retrieve data from the reference.',
    'desktop.fieldError.unknownError': 'There is an error in the input value',
    'desktop.fieldError.invalidFieldType': 'Auto-populated fields cannot be updated',
    'desktop.fieldError.invalidNumber':
      'Copy was not executed because the reference value is not a number',
    'desktop.fieldError.invalidDate':
      'Copy was not executed because the reference format is not appropriate',
    'desktop.fieldError.invalidOption':
      'Copy was not executed because the reference value is not included in the options',
    'desktop.eventError.lookupFailed': 'Lookup for {0} was executed, but {1}',
    'desktop.eventError.lookupFailedUnknown':
      'Lookup for {0} was executed, but it could not be retrieved correctly. Please check if there is an error in the input value.',
  },
  es: {
    'common.cancel': 'Cancelar',
    'common.clear': 'Limpiar',
    'common.get': 'Obtener',

    'desktop.lookupDialog.empty.title':
      'No se encontraron registros que coincidan con los criterios.',
    'desktop.lookupDialog.empty.description.1':
      'Por favor, verifique el valor del campo de búsqueda en la esquina superior izquierda.',
    'desktop.lookupDialog.empty.description.2':
      'La búsqueda solo se realiza en los campos de visualización configurados en el plugin.',
    'desktop.lookupDialog.searchInput.label': 'Buscar registros',
    'desktop.lookupDialog.dynamicCondition.label': '{0} contiene "{1}" en {2}',
    'desktop.lookupDialog.dynamicCondition.label.equal': '{0} es igual a "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.notEqual': '{0} no es igual a "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.include': '{0} contiene "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.exclude': '{0} no contiene "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.greater': '{0} es mayor que "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual': '{0} es mayor o igual que "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.less': '{0} es menor que "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.lessOrEqual': '{0} es menor o igual que "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateBefore': '{0} es anterior a "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual':
      '{0} es anterior o igual a "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateAfter': '{0} es posterior a "{1}"',
    'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual':
      '{0} es posterior o igual a "{1}"',

    'desktop.toast.action.undo': 'Deshacer',
    'desktop.toast.success.undo': 'Se ha deshecho la búsqueda',
    'desktop.toast.success.clear': 'Se ha limpiado el campo de referencia',
    'desktop.toast.error.missingRowNumberInSubtableMode':
      'No se ha especificado el número de fila en el modo de subtabla',
    'desktop.toast.error.unknown': 'Se produjo un error durante la búsqueda',

    'desktop.error.dstFieldNotFound': 'No se encontró el campo de destino de la búsqueda',
    'desktop.error.srcFieldNotFound':
      'No existe el campo de referencia de la búsqueda. Por favor, verifique la configuración del plugin.',
    'desktop.error.dstSubtableFieldNotFound':
      'No se encontró la subtabla donde se debe colocar el campo de búsqueda. Por favor, verifique la configuración del plugin.',
    'desktop.error.dstSubtableRowNotFound':
      'No se encontró la fila de la subtabla de destino de la búsqueda',
    'desktop.error.multipleSrcRecordsFound':
      'Se encontraron múltiples registros que coinciden con el valor ingresado. Por favor, presione el botón de obtener y seleccione uno.',
    'desktop.error.invalidLicense': 'La licencia no es válida',
    'desktop.error.srcRecordNotFound':
      'No se encontraron registros que coincidan con el valor ingresado',
    'desktop.fieldError.buttonNotPressedError':
      'Por favor, presione "Obtener" para obtener datos del campo de referencia.',
    'desktop.fieldError.unknownError': 'Hay un error en el valor ingresado',
    'desktop.fieldError.invalidFieldType': 'No se pueden actualizar los campos de autocompletado',
    'desktop.fieldError.invalidNumber':
      'No se ejecutó la copia porque el valor de referencia no es un número',
    'desktop.fieldError.invalidDate':
      'No se ejecutó la copia porque el formato de referencia no es apropiado',
    'desktop.fieldError.invalidOption':
      'No se ejecutó la copia porque el valor de referencia no está incluido en las opciones',
    'desktop.eventError.lookupFailed': 'Se ejecutó la búsqueda de {0}, pero {1}',
    'desktop.eventError.lookupFailedUnknown':
      'Se ejecutó la búsqueda de {0}, pero no se pudo obtener correctamente. Por favor, verifique si hay algún error en el valor ingresado.',
  },
  zh: {
    'common.cancel': '取消',
    'common.clear': '清除',
    'common.get': '获取',

    'desktop.lookupDialog.empty.title': '未找到符合条件的记录。',
    'desktop.lookupDialog.empty.description.1': '请检查左上角的搜索字段值。',
    'desktop.lookupDialog.empty.description.2': '搜索仅在插件设置的显示字段中执行。',
    'desktop.lookupDialog.searchInput.label': '搜索记录',
    'desktop.lookupDialog.dynamicCondition.label': '{0} 中包含“{1}”的{2}',
    'desktop.lookupDialog.dynamicCondition.label.equal': '{0} 等于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.notEqual': '{0} 不等于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.include': '{0} 包含“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.exclude': '{0} 不包含“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.greater': '{0} 大于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual': '{0} 大于等于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.less': '{0} 小于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.lessOrEqual': '{0} 小于等于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.dateBefore': '{0} 早于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual': '{0} 早于或等于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.dateAfter': '{0} 晚于“{1}”',
    'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual': '{0} 晚于或等于“{1}”',

    'desktop.toast.action.undo': '撤销',
    'desktop.toast.success.undo': '已撤销查找',
    'desktop.toast.success.clear': '已清除引用字段',
    'desktop.toast.error.missingRowNumberInSubtableMode': '子表模式下未指定行号',
    'desktop.toast.error.unknown': '查找时发生错误',

    'desktop.error.dstFieldNotFound': '未找到查找目标字段',
    'desktop.error.srcFieldNotFound': '未找到查找源字段。请检查插件设置。',
    'desktop.error.dstSubtableFieldNotFound': '未找到放置查找字段的子表。请检查插件设置。',
    'desktop.error.dstSubtableRowNotFound': '未找到查找目标子表行',
    'desktop.error.multipleSrcRecordsFound': '找到多个与输入值匹配的记录。请按获取按钮进行选择。',
    'desktop.error.invalidLicense': '许可证无效',
    'desktop.error.srcRecordNotFound': '未找到与输入值匹配的记录',
    'desktop.fieldError.buttonNotPressedError': '请按“获取”按钮，从引用中获取数据。',
    'desktop.fieldError.unknownError': '输入值有误',
    'desktop.fieldError.invalidFieldType': '无法更新自动填充字段',
    'desktop.fieldError.invalidNumber': '由于引用值不是数字，未执行复制',
    'desktop.fieldError.invalidDate': '由于引用格式不正确，未执行复制',
    'desktop.fieldError.invalidOption': '由于引用值未包含在选项中，未执行复制',
    'desktop.eventError.lookupFailed': '执行{0}的查找时，{1}',
    'desktop.eventError.lookupFailedUnknown':
      '执行{0}的查找时，未能正确获取。请检查输入值是否有误。',
  },
  'zh-TW': {
    'common.cancel': '取消',
    'common.clear': '清除',
    'common.get': '取得',

    'desktop.lookupDialog.empty.title': '未找到符合條件的記錄。',
    'desktop.lookupDialog.empty.description.1': '請檢查左上角的搜索字段值。',
    'desktop.lookupDialog.empty.description.2': '搜索僅針對插件中設置的顯示字段進行。',
    'desktop.lookupDialog.searchInput.label': '搜索記錄',
    'desktop.lookupDialog.dynamicCondition.label': '{0} 中「{1}」為{2}',
    'desktop.lookupDialog.dynamicCondition.label.equal': '{0} 等於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.notEqual': '{0} 不等於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.include': '{0} 包含「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.exclude': '{0} 不包含「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.greater': '{0} 大於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.greaterOrEqual': '{0} 大於等於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.less': '{0} 小於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.lessOrEqual': '{0} 小於等於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.dateBefore': '{0} 早於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.dateBeforeOrEqual': '{0} 早於或等於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.dateAfter': '{0} 晚於「{1}」',
    'desktop.lookupDialog.dynamicCondition.label.dateAfterOrEqual': '{0} 晚於或等於「{1}」',

    'desktop.toast.action.undo': '撤銷',
    'desktop.toast.success.undo': '已撤銷查找',
    'desktop.toast.success.clear': '已清除參照字段',
    'desktop.toast.error.missingRowNumberInSubtableMode': '子表模式下未指定行號',
    'desktop.toast.error.unknown': '查找時發生錯誤',

    'desktop.error.dstFieldNotFound': '未找到查找目標字段',
    'desktop.error.srcFieldNotFound': '未找到查找源字段。請檢查插件設置。',
    'desktop.error.dstSubtableFieldNotFound': '未找到設置查找字段的子表。請檢查插件設置。',
    'desktop.error.dstSubtableRowNotFound': '未找到查找目標的子表行',
    'desktop.error.multipleSrcRecordsFound': '找到多個與輸入值匹配的記錄。請按取得按鈕進行選擇。',
    'desktop.error.invalidLicense': '許可證無效',
    'desktop.error.srcRecordNotFound': '未找到與輸入值匹配的記錄',
    'desktop.fieldError.buttonNotPressedError': '請按「取得」按鈕從參照中獲取數據。',
    'desktop.fieldError.unknownError': '輸入值有誤',
    'desktop.fieldError.invalidFieldType': '無法更新自動填充字段',
    'desktop.fieldError.invalidNumber': '由於引用值不是數字，未執行複制',
    'desktop.fieldError.invalidDate': '由於引用格式不正確，未執行複制',
    'desktop.fieldError.invalidOption': '由於引用值未包含在選項中，未執行複制',
    'desktop.eventError.lookupFailed': '執行{0}的查找時，{1}',
    'desktop.eventError.lookupFailedUnknown':
      '執行{0}的查找時，無法正確取得。請檢查輸入值是否有誤。',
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
export function createTranslator(lang: string) {
  const validLang = isSupportedLang(lang) ? lang : defaultLang;

  return function t(key: keyof (typeof ui)[typeof defaultLang], ...args: string[]): string {
    const translations = ui[validLang] as Partial<
      Record<keyof (typeof ui)[typeof defaultLang], string>
    >;
    let translation = translations[key] ?? ui[defaultLang][key];

    // プレースホルダーを置換
    args.forEach((arg, index) => {
      translation = translation.replace(`{${index}}`, arg);
    });

    return translation;
  };
}

export const useTranslations = createTranslator;

export const t = createTranslator(LANGUAGE);

const getMUILang = () => {
  switch (LANGUAGE) {
    case 'en': {
      return enUS;
    }
    case 'zh': {
      return zhCN;
    }
    case 'es': {
      return esES;
    }
    default: {
      return jaJP;
    }
  }
};

/**
 * @param portalContainer Shadow Root の中で描画するときのポータルの出力先。
 *   省略すると（Shadow Root の外で描画する画面）、これまでどおり document.body に出力する。
 */
export const getMUITheme = (portalContainer?: HTMLElement): Theme => {
  // Shadow Root 用の設定（px のフォントサイズ）は、1つ目の引数に入れないと反映されない
  return createTheme(
    withShadowDomMuiThemeOptions(
      {
        palette: {
          primary: {
            main: '#3498db',
          },
        },
      },
      portalContainer
    ),
    getMUILang()
  );
};
