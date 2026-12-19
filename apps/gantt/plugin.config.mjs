// @ts-check
/** @satisfies { Plugin.Meta.Config } */
export default /** @type { const } */ ({
  "id": "ribbit-kintone-plugin-gantt",
  "key": "gantt",
  "pluginReleasePageUrl": "https://ribbit.konomi.app/kintone-plugin/",
  "server": {
    "port": 16801
  },
  "manifest": {
    "base": {
      "manifest_version": 1,
      "version": "1.8.0",
      "type": "APP",
      "name": {
        "en": "Gantt Chart Plugin",
        "ja": "ガントチャートプラグイン",
        "zh": "甘特图插件",
        "zh-TW": "甘特圖外掛",
        "es": "Plugin de gráfico de Gantt",
        "pt-BR": "Plugin de gráfico de Gantt",
        "th": "ปลั๊กอินแผนภูมิแกนต์",
        "ms": "Pemalam Carta Gantt"
      },
      "description": {
        "en": "Plugin to display a Gantt chart for project schedule management.",
        "ja": "ガントチャートを表示し、プロジェクトのスケジュール管理を支援するプラグインです。",
        "zh": "显示甘特图，支持项目日程管理的插件。",
        "zh-TW": "以甘特圖形式顯示記錄期間的外掛。也可以透過拖放操作變更期間的開始日與結束日。",
        "es": "Plugin para mostrar un diagrama de Gantt y ayudar en la gestión del cronograma del proyecto.",
        "pt-BR": "Plugin para exibir um gráfico de Gantt e auxiliar na gestão do cronograma do projeto.",
        "th": "ปลั๊กอินสำหรับแสดงแผนภูมิแกนต์และสนับสนุนการจัดการตารางเวลาของโครงการ",
        "ms": "Pemalam untuk memaparkan carta Gantt dan menyokong pengurusan jadual projek."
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
          "https://kintone-plugin.konomi.app/gantt/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/gantt/desktop.css"
        ]
      },
      "mobile": {
        "js": [
          "https://kintone-plugin.konomi.app/common/desktop.js",
          "https://kintone-plugin.konomi.app/gantt/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/gantt/desktop.css"
        ]
      },
      "config": {
        "js": [
          "https://kintone-plugin.konomi.app/common/config.js",
          "https://kintone-plugin.konomi.app/gantt/config.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/fonts/noto-sans-jp.css",
          "https://kintone-plugin.konomi.app/common/config.css",
          "https://kintone-plugin.konomi.app/gantt/config.css"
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
