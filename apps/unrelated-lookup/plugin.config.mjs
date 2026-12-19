// @ts-check
/** @satisfies { Plugin.Meta.Config } */
export default /** @type { const } */ ({
  "id": "ribbit-kintone-plugin-unrelated-lookup",
  "key": "unrelated-lookup",
  "pluginReleasePageUrl": "https://ribbit.konomi.app/kintone-plugin/",
  "server": {
    "port": 8502
  },
  "manifest": {
    "base": {
      "manifest_version": 1,
      "version": "3.2.0",
      "type": "APP",
      "name": {
        "en": "Unrelated Lookup Plugin",
        "ja": "関連付けないルックアッププラグイン",
        "zh": "无关查找插件",
        "zh-TW": "無關聯查閱外掛",
        "es": "Extensión de Búsqueda Avanzada",
        "pt-BR": "Pesquisa Avançada Estendida",
        "th": "ส่วนขยายการค้นหาขั้นสูง",
        "ms": "Pencarian Lanjutan Lanjutan"
      },
      "description": {
        "en": "This plugin uses a single-line text field instead of a lookup field to achieve data linkage between apps that cannot be realized with standard functions.",
        "ja": "ルックアップフィールドの代わりに文字列1行フィールドを使用し、標準機能では実現できないアプリ間のデータ連携を実現します。エラーの発生しにくいアプリづくりをサポートします。",
        "zh": "该插件使用单行文本字段代替查找字段，以实现标准功能无法实现的应用程序之间的数据联动。它支持创建不易出错的应用程序。",
        "zh-TW": "本外掛實作了移除關聯功能的查閱欄位，避免標準查閱在批次更新或批次匯入時造成阻礙。推薦給以非唯一欄位作為查閱對象的應用程式。",
        "es": "Este plugin utiliza un campo de texto de una sola línea en lugar de un campo de búsqueda para lograr la vinculación de datos entre aplicaciones que no se puede realizar con las funciones estándar.",
        "pt-BR": "Este plugin usa um campo de texto de uma linha em vez de um campo de pesquisa para realizar a vinculação de dados entre aplicativos que não pode ser realizada com as funções padrão.",
        "th": "ปลั๊กอินนี้ใช้ฟิลด์ข้อความบรรทัดเดียวแทนฟิลด์การค้นหาเพื่อให้บรรลุการเชื่อมโยงข้อมูลระหว่างแอปที่ไม่สามารถทำได้ด้วยฟังก์ชันมาตรฐาน",
        "ms": "Pemalam ini menggunakan medan teks baris tunggal sebagai pengganti medan lookup untuk mencapai pengaitan data antara aplikasi yang tidak dapat diwujudkan dengan fungsi standard."
      },
      "icon": "icon-oss.png",
      "homepage_url": {
        "ja": "https://konomi.app",
        "en": "https://konomi.app",
        "zh": "https://konomi.app"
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
          "https://kintone-plugin.konomi.app/unrelated-lookup/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/unrelated-lookup/desktop.css"
        ]
      },
      "mobile": {
        "js": [
          "https://kintone-plugin.konomi.app/common/desktop.js",
          "https://kintone-plugin.konomi.app/unrelated-lookup/desktop.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/desktop.css",
          "https://kintone-plugin.konomi.app/unrelated-lookup/desktop.css"
        ]
      },
      "config": {
        "js": [
          "https://kintone-plugin.konomi.app/common/config.js",
          "https://kintone-plugin.konomi.app/unrelated-lookup/config.js"
        ],
        "css": [
          "https://kintone-plugin.konomi.app/common/fonts/noto-sans-jp.css",
          "https://kintone-plugin.konomi.app/common/config.css",
          "https://kintone-plugin.konomi.app/unrelated-lookup/config.css"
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
