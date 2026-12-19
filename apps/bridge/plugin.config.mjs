// @ts-check
/** @satisfies { Plugin.Meta.Config } */
export default /** @type { const } */ ({
  "id": "ribbit-kintone-plugin-update-bridge",
  "key": "update-bridge",
  "pluginReleasePageUrl": "https://ribbit.konomi.app/kintone-plugin/",
  "server": {
    "port": 26553
  },
  "manifest": {
    "base": {
      "manifest_version": 1,
      "version": "4.3.0",
      "type": "APP",
      "name": {
        "en": "Update Other App Plugin",
        "ja": "アプリ間連携プラグイン",
        "zh": "更新其他应用程序插件",
        "zh-TW": "應用程式間連動外掛",
        "es": "Plugin de actualización de otras aplicaciones",
        "pt-BR": "Plugin de atualização de outro aplicativo",
        "th": "ปลั๊กอินอัปเดตแอปอื่น",
        "ms": "Pemalam Kemas Kini Aplikasi Lain"
      },
      "description": {
        "en": "When a record in the app is updated, it updates the records of other related apps.",
        "ja": "アプリのレコードが更新された際に、関連する他アプリのレコードを更新します",
        "zh": "当应用程序中的记录更新时，它会更新其他相关应用程序的记录。",
        "zh-TW": "當應用程式的記錄被更新時，同時更新其他相關應用程式的記錄。可用於應用程式之間的同步，或讓查閱欄位保持最新狀態。",
        "es": "Cuando se actualiza un registro en la aplicación, actualiza los registros de otras aplicaciones relacionadas.",
        "pt-BR": "Quando um registro no aplicativo é atualizado, ele atualiza os registros de outros aplicativos relacionados.",
        "th": "เมื่อมีการอัปเดตระเบียนในแอป จะอัปเดตระเบียนของแอปอื่นที่เกี่ยวข้อง",
        "ms": "Apabila rekod dalam aplikasi dikemas kini, ia mengemas kini rekod aplikasi lain yang berkaitan."
      },
      "icon": "icon-oss.png",
      "homepage_url": {
        "ja": "https://konomi.app",
        "en": "https://konomi.app"
      },
      "config": {
        "html": "config.html",
        "required_params": []
      }
    },
    "prod": {
      "desktop": {
        "js": [
          "https://kintone-plugin.konomi.app/common/desktop.js",
          "https://kintone-plugin.konomi.app/update-bridge/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/update-bridge/desktop.css"
        ]
      },
      "mobile": {
        "js": [
          "https://kintone-plugin.konomi.app/common/desktop.js",
          "https://kintone-plugin.konomi.app/update-bridge/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/update-bridge/desktop.css"
        ]
      },
      "config": {
        "js": [
          "https://kintone-plugin.konomi.app/common/config.js",
          "https://kintone-plugin.konomi.app/update-bridge/config.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/fonts/noto-sans-jp.css",
          "https://kintone-plugin.konomi.app/common/config.css",
          "https://kintone-plugin.konomi.app/update-bridge/config.css"
        ]
      }
    },
    "standalone": {
      "desktop": {
        "js": [
          "desktop.js"
        ],
        "css": [
          "desktop.css"
        ]
      },
      "mobile": {
        "js": [
          "desktop.js"
        ],
        "css": [
          "desktop.css"
        ]
      },
      "config": {
        "js": [
          "config.js"
        ],
        "css": [
          "config.css"
        ]
      }
    }
  }
});
