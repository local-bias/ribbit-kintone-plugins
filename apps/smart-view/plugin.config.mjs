// @ts-check
/** @satisfies { Plugin.Meta.Config } */
export default /** @type { const } */ ({
  "id": "ribbit-kintone-plugin-smart-view",
  "key": "smart-view",
  "pluginReleasePageUrl": "https://ribbit.konomi.app/kintone-plugin/",
  "server": {
    "port": 4689
  },
  "manifest": {
    "base": {
      "manifest_version": 1,
      "version": "9.3.0",
      "type": "APP",
      "name": {
        "en": "faster search plugin",
        "ja": "一覧高速検索＆絞り込みプラグイン",
        "zh": "更快的搜索插件",
        "zh-TW": "清單高速搜尋與篩選外掛",
        "es": "Complemento de búsqueda rápida",
        "pt-BR": "Plugin de busca rápida",
        "th": "ปลั๊กอินค้นหาอย่างรวดเร็ว",
        "ms": "Pemalam carian pantas"
      },
      "description": {
        "en": "This plugin replaces the default view with a customized view and enables faster searches",
        "ja": "指定した一覧を独自のテーブルに置き換え、高速な検索と絞り込みを実現します。",
        "zh": "此插件用自定义视图替换默认视图并实现更快的搜索",
        "zh-TW": "在清單畫面加入搜尋欄位，輸入文字的瞬間即顯示符合條件的記錄清單。您甚至不需要點擊搜尋按鈕。",
        "es": "Este complemento mejora enormemente la eficiencia del trabajo al conectar sin problemas múltiples aplicaciones además de la búsqueda rápida.",
        "pt-BR": "Este plugin melhora muito a eficiência do trabalho conectando vários aplicativos de forma contínua, além de uma busca rápida.",
        "th": "ปลั๊กอินนี้ช่วยเพิ่มประสิทธิภาพการทำงานอย่างมากโดยการเชื่อมต่อแอปพลิเคชันหลายตัวอย่างไร้รอยต่อ นอกเหนือจากการค้นหาอย่างรวดเร็ว",
        "ms": "Pemalam ini meningkatkan kecekapan kerja dengan ketara dengan menyambungkan berbilang aplikasi secara lancar selain daripada carian pantas."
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
          "https://kintone-plugin.konomi.app/smart-view/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/smart-view/desktop.css"
        ]
      },
      "mobile": {
        "js": [
          "https://kintone-plugin.konomi.app/common/desktop.js",
          "https://kintone-plugin.konomi.app/smart-view/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/smart-view/desktop.css"
        ]
      },
      "config": {
        "js": [
          "https://kintone-plugin.konomi.app/common/config.js",
          "https://kintone-plugin.konomi.app/smart-view/config.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/fonts/noto-sans-jp.css",
          "https://kintone-plugin.konomi.app/common/config.css",
          "https://kintone-plugin.konomi.app/smart-view/config.css"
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
