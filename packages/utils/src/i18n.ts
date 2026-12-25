export const commonUi = {
  ja: {
    'common.config.rootIsLoading': '画面の描画を待機しています',
    'common.config.formIsLoading': '設定情報を取得しています',
    'common.config.sidebar.tab.common.label': '共通設定',
    'common.config.sidebar.tab.label': '設定',
    'common.config.sidebar.tab.defaultLabel': '未設定',
    'common.config.sidebar.context.onCopy': '設定情報をコピーしました',
    'common.config.sidebar.context.onPaste': '設定情報を貼り付けました',
    'common.config.sidebar.context.onPasteFailure': '設定情報の形式が正しくありません',
    'common.config.button.save': '設定を保存',
    'common.config.button.return': 'プラグイン一覧へ戻る',
    'common.config.toast.save': '設定を保存しました',
    'common.config.toast.save.description':
      'アプリ設定に戻り、「アプリを更新」ボタンを押すと、設定が反映されます。',
    'common.config.toast.onConditionDelete': '設定情報を削除しました',
    'common.config.toast.reset': '設定をリセットしました',
    'common.config.toast.import': '設定情報をインポートしました',
    'common.config.toast.export': 'プラグインの設定情報をエクスポートしました',
    'common.config.error.rootNotFound':
      'プラグインのHTMLに、ルート要素が存在しません。プラグイン設定をレンダリングするためには、id="settings"の要素が必要です。',
    'common.config.error.import':
      '設定情報のインポートに失敗しました、ファイルに誤りがないか確認してください',
    'common.config.error.export':
      'プラグインの設定情報のエクスポートに失敗しました。プラグイン開発者にお問い合わせください。',
    'common.config.error.restoreTitle': '保存済み設定の復元に失敗しました',
    'common.config.error.restoreSaveBlocked':
      '保存済み設定の復元に失敗したため、既存設定の上書きを防ぐ目的で保存をロックしています。設定をリセットするか、正常な設定ファイルをインポートしてから保存してください。',
    'common.config.newVersion.title': '新しいバージョンのプラグインが利用可能です',
    'common.config.newVersion.description':
      '最新バージョン（v{0}）が公開されています。リリースページから最新版のプラグインをダウンロードし、インストールしてください。（現在: v{1}）',
    'common.config.newVersion.button': 'リリースページを開く',
  },
  en: {
    'common.config.rootIsLoading': 'Waiting for the screen to render',
    'common.config.formIsLoading': 'Loading settings information',
    'common.config.sidebar.tab.common.label': 'Common Settings',
    'common.config.sidebar.tab.label': 'Settings',
    'common.config.sidebar.tab.defaultLabel': 'Not Set',
    'common.config.sidebar.context.onCopy': 'Settings copied successfully',
    'common.config.sidebar.context.onPaste': 'Settings pasted successfully',
    'common.config.sidebar.context.onPasteFailure': 'Invalid settings format',
    'common.config.button.save': 'Save Settings',
    'common.config.button.return': 'Return to Plugin List',
    'common.config.toast.save': 'Settings saved successfully',
    'common.config.toast.save.description':
      'Return to the app settings and click the "Update App" button to apply the settings.',
    'common.config.toast.onConditionDelete': 'Settings deleted successfully',
    'common.config.toast.reset': 'Settings reset successfully',
    'common.config.toast.import': 'Settings imported successfully',
    'common.config.toast.export': 'Plugin settings exported successfully',
    'common.config.error.rootNotFound':
      "The root element doesn't exist in the plugin's HTML. An element with id='settings' is required to render the plugin settings.",
    'common.config.error.import': 'Failed to import settings, please check for errors in the file.',
    'common.config.error.export':
      "Failed to export plugin's settings. Please contact the plugin developer.",
    'common.config.error.restoreTitle': 'Failed to restore saved settings',
    'common.config.error.restoreSaveBlocked':
      'Saving is locked to prevent overwriting existing settings because restoring saved settings failed. Reset the settings or import a valid settings file before saving.',
    'common.config.newVersion.title': 'A new version of the plugin is available',
    'common.config.newVersion.description':
      'The latest version (v{0}) is available. Please download and install the latest plugin from the release page. (Current: v{1})',
    'common.config.newVersion.button': 'Open Release Page',
  },
  es: {
    'common.config.rootIsLoading': 'Esperando a que se renderice la pantalla',
    'common.config.formIsLoading': 'Cargando información de configuración',
    'common.config.sidebar.tab.common.label': 'Configuración común',
    'common.config.sidebar.tab.label': 'Configuración',
    'common.config.sidebar.tab.defaultLabel': 'No configurado',
    'common.config.sidebar.context.onCopy': 'Configuración copiada con éxito',
    'common.config.sidebar.context.onPaste': 'Configuración pegada con éxito',
    'common.config.sidebar.context.onPasteFailure': 'Formato de configuración no válido',
    'common.config.button.save': 'Guardar configuración',
    'common.config.button.return': 'Volver a la lista de complementos',
    'common.config.toast.save': 'Configuración guardada con éxito',
    'common.config.toast.save.description':
      'Vuelva a la configuración de la aplicación y haga clic en el botón "Actualizar aplicación" para aplicar los cambios.',
    'common.config.toast.onConditionDelete': 'Configuración eliminada con éxito',
    'common.config.toast.reset': 'Configuración restablecida con éxito',
    'common.config.toast.import': 'Configuración importada con éxito',
    'common.config.toast.export': 'Configuración del complemento exportada con éxito',
    'common.config.error.rootNotFound':
      'El elemento raíz no existe en el HTML del complemento. Se requiere un elemento con id="settings" para renderizar la configuración del complemento.',
    'common.config.error.import':
      'Error al importar la configuración, verifique si hay errores en el archivo.',
    'common.config.error.export':
      'Error al exportar la configuración del complemento. Comuníquese con el desarrollador del complemento.',
    'common.config.error.restoreTitle': 'No se pudo restaurar la configuración guardada',
    'common.config.error.restoreSaveBlocked':
      'El guardado está bloqueado para evitar sobrescribir la configuración existente porque falló la restauración. Restablezca la configuración o importe un archivo válido antes de guardar.',
    'common.config.newVersion.title': 'Hay una nueva versión del complemento disponible',
    'common.config.newVersion.description':
      'La última versión (v{0}) está disponible. Descargue e instale la última versión del complemento desde la página de lanzamientos. (Actual: v{1})',
    'common.config.newVersion.button': 'Abrir página de lanzamientos',
  },
  zh: {
    'common.config.rootIsLoading': '等待屏幕渲染',
    'common.config.formIsLoading': '正在加载设置',
    'common.config.sidebar.tab.common.label': '通用设置',
    'common.config.sidebar.tab.label': '设置',
    'common.config.sidebar.tab.defaultLabel': '未设置',
    'common.config.sidebar.context.onCopy': '设置复制成功',
    'common.config.sidebar.context.onPaste': '设置粘贴成功',
    'common.config.sidebar.context.onPasteFailure': '无效的设置格式',
    'common.config.button.save': '保存设置',
    'common.config.button.return': '返回插件列表',
    'common.config.toast.save': '设置保存成功',
    'common.config.toast.save.description': '返回应用设置并点击“更新应用”按钮，即可应用设置。',
    'common.config.toast.onConditionDelete': '设置删除成功',
    'common.config.toast.reset': '设置重置成功',
    'common.config.toast.import': '设置导入成功',
    'common.config.toast.export': '插件设置导出成功',
    'common.config.error.rootNotFound':
      '插件HTML中不存在根元素。需要一个id="settings"的元素来渲染插件设置。',
    'common.config.error.import': '导入设置失败，请检查文件中是否有错误。',
    'common.config.error.export': '插件设置导出失败。请联系插件开发者。',
    'common.config.error.restoreTitle': '无法还原已保存的设置',
    'common.config.error.restoreSaveBlocked':
      '由于还原已保存的设置失败，为防止覆盖现有设置已锁定保存。请重置设置或导入有效的配置文件后再保存。',
    'common.config.newVersion.title': '已有新版本的插件可用',
    'common.config.newVersion.description':
      '最新版本（v{0}）已发布。请从发布页面下载并安装最新版插件。（当前：v{1}）',
    'common.config.newVersion.button': '打开发布页面',
  },
  'zh-TW': {
    'common.config.rootIsLoading': '等待畫面渲染',
    'common.config.formIsLoading': '正在載入設定',
    'common.config.sidebar.tab.common.label': '通用設定',
    'common.config.sidebar.tab.label': '設定',
    'common.config.sidebar.tab.defaultLabel': '未設定',
    'common.config.sidebar.context.onCopy': '設定複製成功',
    'common.config.sidebar.context.onPaste': '設定貼上成功',
    'common.config.sidebar.context.onPasteFailure': '無效的設定格式',
    'common.config.button.save': '保存設定',
    'common.config.button.return': '返回插件列表',
    'common.config.toast.save': '設定保存成功',
    'common.config.toast.save.description':
      '返回應用程式設定並點擊「更新應用程式」按鈕，即可套用設定。',
    'common.config.toast.onConditionDelete': '設定刪除成功',
    'common.config.toast.reset': '設定重置成功',
    'common.config.toast.import': '設定匯入成功',
    'common.config.toast.export': '插件設定匯出成功',
    'common.config.error.rootNotFound':
      '插件HTML中不存在根元素。需要一個id="settings"的元素來渲染插件設置。',
    'common.config.error.import': '導入設置失敗，請檢查文件中是否有錯誤。',
    'common.config.error.export': '插件設置匯出失敗。請聯繫插件開發者。',
    'common.config.error.restoreTitle': '無法還原已儲存的設定',
    'common.config.error.restoreSaveBlocked':
      '由於還原已儲存的設定失敗，為防止覆蓋現有設定已鎖定儲存。請重設設定或匯入有效的設定檔後再儲存。',
    'common.config.newVersion.title': '已有新版本的外掛可供使用',
    'common.config.newVersion.description':
      '最新版本（v{0}）已發布。請從發布頁面下載並安裝最新版外掛。（目前：v{1}）',
    'common.config.newVersion.button': '開啟發布頁面',
  },
  'pt-BR': {
    'common.config.rootIsLoading': 'Aguardando a renderização da tela',
    'common.config.formIsLoading': 'Carregando informações de configuração',
    'common.config.sidebar.tab.common.label': 'Configuração comum',
    'common.config.sidebar.tab.label': 'Configuração',
    'common.config.sidebar.tab.defaultLabel': 'Não configurado',
    'common.config.sidebar.context.onCopy': 'Configuração copiada com sucesso',
    'common.config.sidebar.context.onPaste': 'Configuração colada com sucesso',
    'common.config.sidebar.context.onPasteFailure': 'Formato de configuração inválido',
    'common.config.button.save': 'Salvar configuração',
    'common.config.button.return': 'Voltar à lista de plugins',
    'common.config.toast.save': 'Configuração salva com sucesso',
    'common.config.toast.save.description':
      'Volte às configurações do aplicativo e clique no botão "Atualizar aplicativo" para aplicar as configurações.',
    'common.config.toast.onConditionDelete': 'Configuração excluída com sucesso',
    'common.config.toast.reset': 'Configuração redefinida com sucesso',
    'common.config.toast.import': 'Configuração importada com sucesso',
    'common.config.toast.export': 'Configuração do plugin exportada com sucesso',
    'common.config.error.rootNotFound':
      "O elemento raiz não existe no HTML do plugin. Um elemento com id='settings' é necessário para renderizar as configurações do plugin.",
    'common.config.error.import':
      'Falha ao importar configurações, verifique se há erros no arquivo.',
    'common.config.error.export':
      'Falha ao exportar as configurações do plugin. Entre em contato com o desenvolvedor do plugin.',
    'common.config.error.restoreTitle': 'Falha ao restaurar as configurações salvas',
    'common.config.error.restoreSaveBlocked':
      'O salvamento está bloqueado para evitar sobrescrever as configurações existentes porque a restauração falhou. Redefina as configurações ou importe um arquivo válido antes de salvar.',
    'common.config.newVersion.title': 'Uma nova versão do plugin está disponível',
    'common.config.newVersion.description':
      'A versão mais recente (v{0}) está disponível. Baixe e instale a versão mais recente do plugin na página de lançamentos. (Atual: v{1})',
    'common.config.newVersion.button': 'Abrir página de lançamentos',
  },
  th: {
    'common.config.rootIsLoading': 'กำลังรอการแสดงผลหน้าจอ',
    'common.config.formIsLoading': 'กำลังโหลดข้อมูลการตั้งค่า',
    'common.config.sidebar.tab.common.label': 'การตั้งค่าทั่วไป',
    'common.config.sidebar.tab.label': 'การตั้งค่า',
    'common.config.sidebar.tab.defaultLabel': 'ยังไม่ได้ตั้งค่า',
    'common.config.sidebar.context.onCopy': 'คัดลอกการตั้งค่าเรียบร้อยแล้ว',
    'common.config.sidebar.context.onPaste': 'วางการตั้งค่าเรียบร้อยแล้ว',
    'common.config.sidebar.context.onPasteFailure': 'รูปแบบการตั้งค่าไม่ถูกต้อง',
    'common.config.button.save': 'บันทึกการตั้งค่า',
    'common.config.button.return': 'กลับไปที่รายการปลั๊กอิน',
    'common.config.toast.save': 'บันทึกการตั้งค่าเรียบร้อยแล้ว',
    'common.config.toast.save.description': 'กลับไปที่การตั้งค่าแอปและคลิกปุ่ม "อัปเดตแอป" เพื่อนำการตั้งค่าไปใช้',
    'common.config.toast.onConditionDelete': 'ลบการตั้งค่าเรียบร้อยแล้ว',
    'common.config.toast.reset': 'รีเซ็ตการตั้งค่าเรียบร้อยแล้ว',
    'common.config.toast.import': 'นำเข้าการตั้งค่าเรียบร้อยแล้ว',
    'common.config.toast.export': 'ส่งออกการตั้งค่าปลั๊กอินเรียบร้อยแล้ว',
    'common.config.error.rootNotFound':
      "ไม่มีองค์ประกอบรากใน HTML ของปลั๊กอิน ต้องมีองค์ประกอบที่มี id='settings' เพื่อเรนเดอร์การตั้งค่าปลั๊กอิน",
    'common.config.error.import': 'นำเข้าการตั้งค่าล้มเหลว โปรดตรวจสอบข้อผิดพลาดในไฟล์',
    'common.config.error.export': 'ส่งออกการตั้งค่าปลั๊กอินล้มเหลว โปรดติดต่อผู้พัฒนาปลั๊กอิน',
    'common.config.error.restoreTitle': 'ไม่สามารถกู้คืนการตั้งค่าที่บันทึกไว้ได้',
    'common.config.error.restoreSaveBlocked':
      'ล็อกการบันทึกไว้เพื่อป้องกันการเขียนทับการตั้งค่าเดิมเนื่องจากกู้คืนการตั้งค่าไม่สำเร็จ กรุณารีเซ็ตการตั้งค่าหรือนำเข้าไฟล์การตั้งค่าที่ถูกต้องก่อนบันทึก',
    'common.config.newVersion.title': 'มีปลั๊กอินเวอร์ชันใหม่พร้อมใช้งาน',
    'common.config.newVersion.description':
      'เวอร์ชันล่าสุด (v{0}) พร้อมใช้งานแล้ว โปรดดาวน์โหลดและติดตั้งปลั๊กอินเวอร์ชันล่าสุดจากหน้าเผยแพร่ (ปัจจุบัน: v{1})',
    'common.config.newVersion.button': 'เปิดหน้าเผยแพร่',
  },
} as const;

/**
 * 指定された言語に対応する翻訳関数を返します。
 * @param lang - 言語のキー
 * @returns 指定された言語に対応する翻訳関数
 */
export function createTranslations<
  UI extends { [lang: string]: { [key: string]: string } },
  Lang extends keyof UI = 'ja',
>(params: { ui: UI; lang: string; defaultLang?: Lang }) {
  const { ui, lang, defaultLang = 'ja' as Lang } = params;
  const validLang = Object.hasOwn(ui, lang) ? lang : defaultLang;

  return function t(key: keyof UI[Lang], ...args: string[]): string {
    const keyStr = String(key);
    const langDict = Object.hasOwn(ui, validLang)
      ? (ui[validLang as keyof UI] as Record<string, string | undefined>)
      : undefined;
    const defaultDict = Object.hasOwn(ui, defaultLang)
      ? (ui[defaultLang] as Record<string, string | undefined>)
      : undefined;
    const langValue = langDict && Object.hasOwn(langDict, keyStr) ? langDict[keyStr] : undefined;
    const defaultValue =
      defaultDict && Object.hasOwn(defaultDict, keyStr) ? defaultDict[keyStr] : undefined;
    const translation = langValue ?? defaultValue ?? '';

    if (args.length === 0) {
      return translation;
    }

    return translation.replace(/\{(\d+)\}/g, (match, indexStr: string) => {
      const index = Number(indexStr);
      return index < args.length ? (args[index] ?? '') : match;
    });
  };
}

export type TranslationFunction = ReturnType<typeof createTranslations<typeof commonUi>>;
