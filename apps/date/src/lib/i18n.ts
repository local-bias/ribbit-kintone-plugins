import { commonUi, createTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.condition.targetFieldCode.title': '対象フィールド',
    'config.condition.targetFieldCode.description':
      'プラグインによって制御する対象となるフィールドを指定してください。テーブル内のフィールドも選択できます。',
    'config.condition.targetFieldCode.label': '対象フィールド',
    'config.condition.targetFieldCode.placeholder': 'フィールド名(フィールドコード)',
    'config.condition.isTargetFieldDisabled.label': 'フィールドを直接編集することを禁止する',
    'config.condition.basisType.title': '基準となる日付',
    'config.condition.basisType.description':
      '基準となる日付を指定してください。現在の日付を基準にするか、フィールドの値を基準にするかを選択します。',
    'config.condition.basisFieldCode.title': '基準フィールド',
    'config.condition.basisFieldCode.description':
      '基準とするフィールドを指定してください。基準日がフィールドの値になります。文字列一行フィールドを設定することもできますが、日付のフォーマットとして適切でない場合はエラーとなります。',
    'config.condition.basisFieldCode.label': '基準フィールド',
    'config.condition.adjustments.title': '日付の制御',
    'config.condition.adjustments.description': '基準日から加算・減算を行う方法を設定します',
    'config.condition.calculations.title': '計算設定',
    'config.condition.calculations.description':
      '他フィールドの値に応じて実行する計算を複数登録できます。上から順に適用条件を評価し、最初に一致した計算が実行されます。',
    'config.condition.calculations.defaultLabel': '計算',
    'config.condition.calculations.label.field': '計算名（任意）',
    'config.condition.calculations.label.placeholder': '例: 通常納期、特急対応など',
    'config.condition.calculations.add': '計算を追加',
    'config.condition.calculations.moveUp': '上へ移動（優先度を上げる）',
    'config.condition.calculations.moveDown': '下へ移動（優先度を下げる）',
    'config.condition.calculations.duplicate': 'この計算を複製',
    'config.condition.calculations.delete': 'この計算を削除',
    'config.condition.calculations.matchConditions.title': '適用条件',
    'config.condition.calculations.matchConditions.description':
      'この計算を実行する条件を設定します。条件を指定しない場合は、すべてのレコードに一致する既定の計算として扱われます。',
    'config.condition.calculations.matchConditions.always': '条件なし（常に適用）',
    'config.condition.calculations.matchConditions.shadowingWarning':
      '適用条件が未設定のため、この計算が常に優先され、これより下の計算は実行されません。条件を設定するか、末尾へ移動してください。',
    'config.condition.calculations.matchConditions.add': '適用条件を追加',
    'config.condition.calculations.matchConditions.delete': 'この条件を削除',
    'config.condition.calculations.matchConditions.logic': '複数条件の結合方法',
    'config.condition.calculations.matchConditions.logic.and': 'すべての条件を満たす（AND）',
    'config.condition.calculations.matchConditions.logic.or': 'いずれかの条件を満たす（OR）',
    'config.condition.calculations.matchConditions.summaryCount': '件の条件',
    'config.condition.calculations.unmatchedBehavior.title': 'いずれの計算にも一致しない場合の動作',
    'config.condition.calculations.unmatchedBehavior.keep': '対象フィールドの値を変更しない',
    'config.condition.calculations.unmatchedBehavior.clear': '対象フィールドの値を空にする',
    'config.condition.bulkUpdate.title': '一括更新',
    'config.condition.bulkUpdate.description':
      '一覧の検索条件に一致するレコードを一括更新することができます。設定を有効にすると、一覧に一括更新ボタンを表示します。',
    'config.condition.isBulkUpdateButtonVisible.label': '一括更新ボタンを表示する',
    'config.condition.isBulkUpdateButtonVisibleForSpecificEntities.label':
      '一括更新ボタンを表示するユーザーを制御する',
    'config.sidebar.rulesCount': 'ルール',
    'config.sidebar.copyFailed': 'クリップボードへのコピーに失敗しました',
    'config.condition.delete.button': 'この設定を削除',
    'config.condition.delete.dialog.title': 'この設定を削除しますか？',
    'config.condition.delete.dialog.description':
      '選択中の日付制御設定を削除します。この操作は「設定を保存」を押すまで確定されません。',
    'config.condition.delete.dialog.cancel': 'キャンセル',
    'config.condition.delete.dialog.confirm': '削除する',

    'desktop.bulkUpdate.dialog.title': '一括更新',
    'desktop.bulkUpdate.dialog.actions.run': '実行',
    'desktop.bulkUpdate.dialog.actions.cancel': 'キャンセル',
    'desktop.bulkUpdate.dialog.content.confirm.text1':
      '現在の一覧の検索条件に一致するすべてのレコードを一括で更新します。よろしければ「実行」をクリックしてください。',
    'desktop.bulkUpdate.dialog.content.confirm.length': '更新対象レコード数',
    'desktop.bulkUpdate.dialog.content.confirm.skipped':
      '更新条件を満たさずスキップされるレコード数',
    'desktop.bulkUpdate.dialog.content.confirm.unit': '件',
    'desktop.bulkUpdate.dialog.content.loader.getRecords': '対象レコードを取得しています',
    'desktop.bulkUpdate.dialog.content.loader.updateRecords': 'レコードを更新しています',
    'desktop.bulkUpdate.dialog.content.success.title': '更新が完了しました',
    'desktop.bulkUpdate.dialog.content.success.description': '件のレコードを更新しました',
    'desktop.bulkUpdate.dialog.content.notFound.title': '更新対象が見つかりませんでした',
    'desktop.bulkUpdate.dialog.content.notFound.description':
      '現在の検索条件に一致する更新可能なレコードは存在しません。',
    'desktop.bulkUpdate.dialog.content.error.getRecords': 'レコードの取得に失敗しました',
    'desktop.bulkUpdate.dialog.content.error.updateRecords': 'レコードの更新に失敗しました',
    'desktop.bulkUpdate.dialog.content.error.details': 'エラーの詳細',
    'desktop.validation.error.targetFieldCode': '更新対象となるフィールドが存在しません。',
    'desktop.validation.error.basisFieldCode': '計算の基準となるフィールドが存在しません。',
    'desktop.validation.error.targetFieldCode.invalid':
      '更新対象となるフィールドが日付フィールドではありません。',
    'desktop.validation.error.basisFieldCode.invalid': '計算の基準となるフィールドの値が不正です。',
    'desktop.validation.error.noMatchingCalculation': '一致する計算条件がありません。',
  },
  en: {
    'config.condition.targetFieldCode.title': 'Target Field',
    'config.condition.targetFieldCode.description':
      'Specify the field to be controlled by the plugin. Fields inside a table can also be selected.',
    'config.condition.targetFieldCode.label': 'Target Field',
    'config.condition.targetFieldCode.placeholder': 'Field Name (Field Code)',
    'config.condition.isTargetFieldDisabled.label': 'Prohibit direct editing of the field',
    'config.condition.basisType.title': 'Reference Date',
    'config.condition.basisType.description':
      'Specify the reference date. Choose whether to base it on the current date or the value of a field.',
    'config.condition.basisFieldCode.title': 'Reference Field',
    'config.condition.basisFieldCode.description':
      'Specify the field to be used as the reference. The reference date will be the value of this field. You can also set a single-line text field, but if the format is not appropriate for a date, it will result in an error.',
    'config.condition.basisFieldCode.label': 'Reference Field',
    'config.condition.adjustments.title': 'Date Control',
    'config.condition.adjustments.description':
      'Set how to add or subtract from the reference date',
    'config.condition.calculations.title': 'Calculation Rules',
    'config.condition.calculations.description':
      'You can register multiple calculations and switch them dynamically based on other field values. Rules are evaluated from top to bottom, and the first matching calculation is applied.',
    'config.condition.calculations.defaultLabel': 'Calculation ',
    'config.condition.calculations.label.field': 'Calculation Name (optional)',
    'config.condition.calculations.label.placeholder': 'e.g. Standard, Urgent',
    'config.condition.calculations.add': 'Add Calculation',
    'config.condition.calculations.moveUp': 'Move up (higher priority)',
    'config.condition.calculations.moveDown': 'Move down (lower priority)',
    'config.condition.calculations.duplicate': 'Duplicate calculation',
    'config.condition.calculations.delete': 'Delete calculation',
    'config.condition.calculations.matchConditions.title': 'Applying Conditions',
    'config.condition.calculations.matchConditions.description':
      'Specify conditions for when this calculation applies. If no condition is set, it matches all records as a default fallback.',
    'config.condition.calculations.matchConditions.always': 'No condition (always apply)',
    'config.condition.calculations.matchConditions.shadowingWarning':
      'Because no condition is set, this calculation always matches first and calculations below it will not run. Add a condition or move this calculation to the bottom.',
    'config.condition.calculations.matchConditions.add': 'Add condition',
    'config.condition.calculations.matchConditions.delete': 'Delete condition',
    'config.condition.calculations.matchConditions.logic': 'Condition Combination',
    'config.condition.calculations.matchConditions.logic.and': 'Match all conditions (AND)',
    'config.condition.calculations.matchConditions.logic.or': 'Match any condition (OR)',
    'config.condition.calculations.matchConditions.summaryCount': ' condition(s)',
    'config.condition.calculations.unmatchedBehavior.title': 'When no calculation matches',
    'config.condition.calculations.unmatchedBehavior.keep': 'Keep current target field value',
    'config.condition.calculations.unmatchedBehavior.clear': 'Clear target field value',
    'config.condition.bulkUpdate.title': 'Bulk Update',
    'config.condition.bulkUpdate.description':
      'You can bulk update records that match the search criteria in the list. When enabled, a bulk update button will be displayed in the list.',
    'config.condition.isBulkUpdateButtonVisible.label': 'Show Bulk Update Button',
    'config.condition.isBulkUpdateButtonVisibleForSpecificEntities.label':
      'Control which users can see the bulk update button',
    'config.sidebar.rulesCount': ' rules',
    'config.sidebar.copyFailed': 'Failed to copy to clipboard',
    'config.condition.delete.button': 'Delete this setting',
    'config.condition.delete.dialog.title': 'Delete this setting?',
    'config.condition.delete.dialog.description':
      'The selected date control setting will be deleted. Changes are not finalized until you click "Save Settings".',
    'config.condition.delete.dialog.cancel': 'Cancel',
    'config.condition.delete.dialog.confirm': 'Delete',
    'config.sidebar.tab.label': 'Settings',
    'config.button.save': 'Save Settings',
    'config.button.return': 'Return to Plugin List',
    'config.toast.save': 'Settings saved',
    'config.toast.reset': 'Settings reset',
    'config.toast.import': 'Settings imported',
    'config.toast.export': 'Plugin settings exported',
    'config.error.root':
      'No root element found in the plugin HTML. An element with id="settings" is required to render the plugin settings.',
    'config.error.import': 'Failed to import settings. Please check the file for errors.',
    'config.error.export': 'Failed to export plugin settings. Please contact the plugin developer.',

    'desktop.bulkUpdate.dialog.title': 'Bulk Update',
    'desktop.bulkUpdate.dialog.actions.run': 'Execute',
    'desktop.bulkUpdate.dialog.actions.cancel': 'Cancel',
    'desktop.bulkUpdate.dialog.content.confirm.text1':
      'All records matching the current list search criteria will be updated in bulk. Click "Execute" to proceed.',
    'desktop.bulkUpdate.dialog.content.confirm.length': 'Records to update',
    'desktop.bulkUpdate.dialog.content.confirm.skipped':
      'Records to be skipped (validation failed)',
    'desktop.bulkUpdate.dialog.content.confirm.unit': ' records',
    'desktop.bulkUpdate.dialog.content.loader.getRecords': 'Retrieving target records',
    'desktop.bulkUpdate.dialog.content.loader.updateRecords': 'Updating records',
    'desktop.bulkUpdate.dialog.content.success.title': 'Update Complete',
    'desktop.bulkUpdate.dialog.content.success.description': ' records updated',
    'desktop.bulkUpdate.dialog.content.notFound.title': 'No Update Targets Found',
    'desktop.bulkUpdate.dialog.content.notFound.description':
      'No updatable records matching the current criteria were found.',
    'desktop.bulkUpdate.dialog.content.error.getRecords': 'Failed to retrieve records',
    'desktop.bulkUpdate.dialog.content.error.updateRecords': 'Failed to update records',
    'desktop.bulkUpdate.dialog.content.error.details': 'Error details',
    'desktop.validation.error.targetFieldCode': 'The target field for the update does not exist.',
    'desktop.validation.error.basisFieldCode':
      'The reference field for the calculation does not exist.',
    'desktop.validation.error.targetFieldCode.invalid':
      'The target field for the update is not a date field.',
    'desktop.validation.error.basisFieldCode.invalid':
      'The value of the reference field for the calculation is invalid.',
    'desktop.validation.error.noMatchingCalculation': 'No calculation condition matched.',
  },
  es: {
    'config.condition.targetFieldCode.title': 'Campo objetivo',
    'config.condition.targetFieldCode.description':
      'Especifique el campo que será controlado por el plugin. También puede seleccionar campos dentro de una tabla.',
    'config.condition.targetFieldCode.label': 'Campo objetivo',
    'config.condition.targetFieldCode.placeholder': 'Nombre del campo (código del campo)',
    'config.condition.isTargetFieldDisabled.label': 'Prohibir la edición directa del campo',
    'config.condition.basisType.title': 'Fecha de referencia',
    'config.condition.basisType.description':
      'Especifique la fecha de referencia. Puede elegir entre la fecha actual o el valor de un campo.',
    'config.condition.basisFieldCode.title': 'Campo de referencia',
    'config.condition.basisFieldCode.description':
      'Especifique el campo que será la referencia. La fecha de referencia será el valor de este campo. También puede configurar un campo de texto de una sola línea, pero si el formato de la fecha no es adecuado, se producirá un error.',
    'config.condition.basisFieldCode.label': 'Campo de referencia',
    'config.condition.adjustments.title': 'Control de fecha',
    'config.condition.adjustments.description':
      'Configure cómo sumar o restar días a la fecha de referencia',
    'config.condition.calculations.title': 'Reglas de cálculo',
    'config.condition.calculations.description':
      'Puede registrar múltiples cálculos y cambiarlos dinámicamente según el valor de otros campos. Se evalúan de arriba a abajo y se aplica el primero que coincida.',
    'config.condition.calculations.defaultLabel': 'Cálculo ',
    'config.condition.calculations.label.field': 'Nombre del cálculo (opcional)',
    'config.condition.calculations.label.placeholder': 'Ej: Estándar, Urgente',
    'config.condition.calculations.add': 'Agregar cálculo',
    'config.condition.calculations.moveUp': 'Subir (mayor prioridad)',
    'config.condition.calculations.moveDown': 'Bajar (menor prioridad)',
    'config.condition.calculations.duplicate': 'Duplicar cálculo',
    'config.condition.calculations.delete': 'Eliminar cálculo',
    'config.condition.calculations.matchConditions.title': 'Condiciones de aplicación',
    'config.condition.calculations.matchConditions.description':
      'Especifique las condiciones para aplicar este cálculo. Si no se define ninguna condición, se aplicará siempre como cálculo predeterminado.',
    'config.condition.calculations.matchConditions.always': 'Sin condición (aplicar siempre)',
    'config.condition.calculations.matchConditions.shadowingWarning':
      'Al no tener condiciones, este cálculo siempre coincidirá primero y los cálculos inferiores no se ejecutarán. Agregue una condición o muévalo al final.',
    'config.condition.calculations.matchConditions.add': 'Agregar condición',
    'config.condition.calculations.matchConditions.delete': 'Eliminar condición',
    'config.condition.calculations.matchConditions.logic': 'Combinación de condiciones',
    'config.condition.calculations.matchConditions.logic.and':
      'Cumplir todas las condiciones (AND)',
    'config.condition.calculations.matchConditions.logic.or': 'Cumplir alguna condición (OR)',
    'config.condition.calculations.matchConditions.summaryCount': ' condición(es)',
    'config.condition.calculations.unmatchedBehavior.title': 'Cuando ningún cálculo coincide',
    'config.condition.calculations.unmatchedBehavior.keep':
      'Mantener el valor actual del campo objetivo',
    'config.condition.calculations.unmatchedBehavior.clear': 'Vaciar el campo objetivo',
    'config.condition.bulkUpdate.title': 'Actualización masiva',
    'config.condition.bulkUpdate.description':
      'Puede actualizar en masa los registros que coincidan con los criterios de búsqueda de la lista. Si habilita esta configuración, se mostrará un botón de actualización masiva en la lista.',
    'config.condition.isBulkUpdateButtonVisible.label': 'Mostrar botón de actualización masiva',
    'config.condition.isBulkUpdateButtonVisibleForSpecificEntities.label':
      'Controlar los usuarios que pueden ver el botón de actualización masiva',
    'config.sidebar.rulesCount': ' reglas',
    'config.sidebar.copyFailed': 'Error al copiar al portapapeles',
    'config.condition.delete.button': 'Eliminar esta configuración',
    'config.condition.delete.dialog.title': '¿Eliminar esta configuración?',
    'config.condition.delete.dialog.description':
      'Se eliminará la configuración de control de fecha seleccionada. Los cambios no se guardarán hasta que haga clic en "Guardar configuración".',
    'config.condition.delete.dialog.cancel': 'Cancelar',
    'config.condition.delete.dialog.confirm': 'Eliminar',
    'config.sidebar.tab.label': 'Configuración',
    'config.button.save': 'Guardar configuración',
    'config.button.return': 'Volver a la lista de plugins',
    'config.toast.save': 'Configuración guardada',
    'config.toast.reset': 'Configuración restablecida',
    'config.toast.import': 'Información de configuración importada',
    'config.toast.export': 'Información de configuración del plugin exportada',
    'config.error.root':
      'No hay un elemento raíz en el HTML del plugin. Se necesita un elemento con id="settings" para renderizar la configuración del plugin.',
    'config.error.import':
      'Error al importar la información de configuración, verifique que el archivo no tenga errores',
    'config.error.export':
      'Error al exportar la información de configuración del plugin. Contacte al desarrollador del plugin.',

    'desktop.bulkUpdate.dialog.title': 'Actualización masiva',
    'desktop.bulkUpdate.dialog.actions.run': 'Ejecutar',
    'desktop.bulkUpdate.dialog.actions.cancel': 'Cancelar',
    'desktop.bulkUpdate.dialog.content.confirm.text1':
      'Se actualizarán en masa todos los registros que coincidan con los criterios de búsqueda actuales. Haga clic en "Ejecutar" para continuar.',
    'desktop.bulkUpdate.dialog.content.confirm.length': 'Registros a actualizar',
    'desktop.bulkUpdate.dialog.content.confirm.skipped': 'Registros omitidos (validación fallida)',
    'desktop.bulkUpdate.dialog.content.confirm.unit': ' registros',
    'desktop.bulkUpdate.dialog.content.loader.getRecords': 'Obteniendo registros objetivo',
    'desktop.bulkUpdate.dialog.content.loader.updateRecords': 'Actualizando registros',
    'desktop.bulkUpdate.dialog.content.success.title': 'Actualización completada',
    'desktop.bulkUpdate.dialog.content.success.description': ' registros actualizados',
    'desktop.bulkUpdate.dialog.content.notFound.title':
      'No se encontraron registros para actualizar',
    'desktop.bulkUpdate.dialog.content.notFound.description':
      'No se encontraron registros actualizables que coincidan con los criterios actuales.',
    'desktop.bulkUpdate.dialog.content.error.getRecords': 'Error al obtener los registros',
    'desktop.bulkUpdate.dialog.content.error.updateRecords': 'Error al actualizar los registros',
    'desktop.bulkUpdate.dialog.content.error.details': 'Detalles del error',
    'desktop.validation.error.targetFieldCode':
      'El campo objetivo para la actualización no existe.',
    'desktop.validation.error.basisFieldCode': 'El campo de referencia para el cálculo no existe.',
    'desktop.validation.error.targetFieldCode.invalid':
      'El campo objetivo para la actualización no es un campo de fecha.',
    'desktop.validation.error.basisFieldCode.invalid':
      'El valor del campo de referencia es inválido.',
    'desktop.validation.error.noMatchingCalculation': 'Ninguna condición de cálculo coincidió.',
  },
  zh: {
    'config.condition.targetFieldCode.title': '目标字段',
    'config.condition.targetFieldCode.description':
      '请指定由插件控制的目标字段。也可以选择表格内的字段。',
    'config.condition.targetFieldCode.label': '目标字段',
    'config.condition.targetFieldCode.placeholder': '字段名（字段代码）',
    'config.condition.isTargetFieldDisabled.label': '禁止直接编辑字段',
    'config.condition.basisType.title': '基准日期',
    'config.condition.basisType.description':
      '请指定基准日期。选择以当前日期为基准或以字段值为基准。',
    'config.condition.basisFieldCode.title': '基准字段',
    'config.condition.basisFieldCode.description':
      '请指定基准字段。基准日期将是字段的值。您也可以设置单行文本字段，但如果格式不正确，将会出错。',
    'config.condition.basisFieldCode.label': '基准字段',
    'config.condition.adjustments.title': '日期控制',
    'config.condition.adjustments.description': '设置从基准日期加减的方法',
    'config.condition.calculations.title': '计算规则',
    'config.condition.calculations.description':
      '可以根据其他字段的值注册多个计算规则并动态切换。系统将从上到下依次评估条件，并执行第一个匹配的计算。',
    'config.condition.calculations.defaultLabel': '计算',
    'config.condition.calculations.label.field': '计算名称（可选）',
    'config.condition.calculations.label.placeholder': '例如：常规交期、加急处理',
    'config.condition.calculations.add': '添加计算',
    'config.condition.calculations.moveUp': '上移（提高优先级）',
    'config.condition.calculations.moveDown': '下移（降低优先级）',
    'config.condition.calculations.duplicate': '复制此计算',
    'config.condition.calculations.delete': '删除此计算',
    'config.condition.calculations.matchConditions.title': '适用条件',
    'config.condition.calculations.matchConditions.description':
      '设置执行此计算的条件。如果未设置条件，则作为适用于所有记录的默认计算。',
    'config.condition.calculations.matchConditions.always': '无条件（始终适用）',
    'config.condition.calculations.matchConditions.shadowingWarning':
      '由于未设置适用条件，此计算将始终优先执行，其下方的计算不会被执行。请添加条件或将此计算移至末尾。',
    'config.condition.calculations.matchConditions.add': '添加条件',
    'config.condition.calculations.matchConditions.delete': '删除此条件',
    'config.condition.calculations.matchConditions.logic': '多条件组合方式',
    'config.condition.calculations.matchConditions.logic.and': '满足所有条件（AND）',
    'config.condition.calculations.matchConditions.logic.or': '满足任意条件（OR）',
    'config.condition.calculations.matchConditions.summaryCount': '个条件',
    'config.condition.calculations.unmatchedBehavior.title': '无任何计算匹配时的操作',
    'config.condition.calculations.unmatchedBehavior.keep': '保持目标字段当前值不变',
    'config.condition.calculations.unmatchedBehavior.clear': '清空目标字段的值',
    'config.condition.bulkUpdate.title': '批量更新',
    'config.condition.bulkUpdate.description':
      '可以批量更新符合列表搜索条件的记录。启用设置后，将在列表中显示批量更新按钮。',
    'config.condition.isBulkUpdateButtonVisible.label': '显示批量更新按钮',
    'config.condition.isBulkUpdateButtonVisibleForSpecificEntities.label':
      '控制显示批量更新按钮的用户',
    'config.sidebar.rulesCount': '条规则',
    'config.sidebar.copyFailed': '复制到剪贴板失败',
    'config.condition.delete.button': '删除此设置',
    'config.condition.delete.dialog.title': '要删除此设置吗？',
    'config.condition.delete.dialog.description':
      '将删除当前选中的日期控制设置。点击“保存设置”前不会正式生效。',
    'config.condition.delete.dialog.cancel': '取消',
    'config.condition.delete.dialog.confirm': '删除',
    'config.sidebar.tab.label': '设置',
    'config.button.save': '保存设置',
    'config.button.return': '返回插件列表',
    'config.toast.save': '设置已保存',
    'config.toast.reset': '设置已重置',
    'config.toast.import': '设置信息已导入',
    'config.toast.export': '插件设置信息已导出',
    'config.error.root': '插件的HTML中不存在根元素。要渲染插件设置，需要一个id="settings"的元素。',
    'config.error.import': '导入设置信息失败，请检查文件是否有误',
    'config.error.export': '导出插件设置信息失败。请联系插件开发者。',

    'desktop.bulkUpdate.dialog.title': '批量更新',
    'desktop.bulkUpdate.dialog.actions.run': '执行',
    'desktop.bulkUpdate.dialog.actions.cancel': '取消',
    'desktop.bulkUpdate.dialog.content.confirm.text1':
      '将批量更新符合当前列表搜索条件的所有记录。点击"执行"以继续。',
    'desktop.bulkUpdate.dialog.content.confirm.length': '待更新记录数',
    'desktop.bulkUpdate.dialog.content.confirm.skipped': '跳过的记录数（验证失败）',
    'desktop.bulkUpdate.dialog.content.confirm.unit': '条',
    'desktop.bulkUpdate.dialog.content.loader.getRecords': '正在获取目标记录',
    'desktop.bulkUpdate.dialog.content.loader.updateRecords': '正在更新记录',
    'desktop.bulkUpdate.dialog.content.success.title': '更新完成',
    'desktop.bulkUpdate.dialog.content.success.description': '条记录已更新',
    'desktop.bulkUpdate.dialog.content.notFound.title': '未找到更新目标',
    'desktop.bulkUpdate.dialog.content.notFound.description': '未找到符合当前条件的可更新记录。',
    'desktop.bulkUpdate.dialog.content.error.getRecords': '获取记录失败',
    'desktop.bulkUpdate.dialog.content.error.updateRecords': '更新记录失败',
    'desktop.bulkUpdate.dialog.content.error.details': '错误详情',
    'desktop.validation.error.targetFieldCode': '不存在更新目标字段。',
    'desktop.validation.error.basisFieldCode': '不存在计算基准字段。',
    'desktop.validation.error.targetFieldCode.invalid': '更新目标字段不是日期字段。',
    'desktop.validation.error.basisFieldCode.invalid': '计算基准字段的值无效。',
    'desktop.validation.error.noMatchingCalculation': '没有匹配的计算条件。',
  },
  'zh-TW': {},
} as const);

export const t = createTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
