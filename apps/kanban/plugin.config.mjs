// @ts-check
/** @satisfies { Plugin.Meta.Config } */
export default /** @type { const } */ ({
  "id": "ribbit-kintone-plugin-kanban",
  "key": "kanban",
  "pluginReleasePageUrl": "https://ribbit.konomi.app/kintone-plugin/",
  "server": {
    "port": 16802
  },
  "manifest": {
    "base": {
      "manifest_version": 1,
      "version": "3.3.0",
      "type": "APP",
      "name": {
        "en": "Kanban Board Plugin",
        "ja": "カンバンボードプラグイン",
        "zh": "看板插件",
        "zh-TW": "看板外掛",
        "es": "Plugin de tablero Kanban",
        "pt-BR": "Plugin de quadro Kanban",
        "th": "ปลั๊กอินกระดานคัมบัง",
        "ms": "Pemalam Papan Kanban"
      },
      "description": {
        "en": "Plugin to display a Kanban board for task and workflow management.",
        "ja": "カンバンボードを表示し、タスクやワークフローの管理を支援するプラグインです。",
        "zh": "显示看板，支持任务和工作流管理的插件。",
        "zh-TW": "以看板形式顯示記錄的外掛。可透過拖放操作變更狀態或負責人。",
        "es": "Plugin para mostrar un tablero Kanban y ayudar en la gestión de tareas y flujos de trabajo.",
        "pt-BR": "Plugin para exibir um quadro Kanban e auxiliar na gestão de tarefas e fluxos de trabalho.",
        "th": "ปลั๊กอินสำหรับแสดงกระดานคัมบังและสนับสนุนการจัดการงานและเวิร์กโฟลว์",
        "ms": "Pemalam untuk memaparkan papan Kanban dan menyokong pengurusan tugas dan aliran kerja."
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
          "https://kintone-plugin.konomi.app/kanban/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/kanban/desktop.css"
        ]
      },
      "mobile": {
        "js": [
          "https://kintone-plugin.konomi.app/common/desktop.js",
          "https://kintone-plugin.konomi.app/kanban/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/kanban/desktop.css"
        ]
      },
      "config": {
        "js": [
          "https://kintone-plugin.konomi.app/common/config.js",
          "https://kintone-plugin.konomi.app/kanban/config.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/fonts/noto-sans-jp.css",
          "https://kintone-plugin.konomi.app/common/config.css",
          "https://kintone-plugin.konomi.app/kanban/config.css"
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
