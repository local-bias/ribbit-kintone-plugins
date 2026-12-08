// @ts-check
import { definePluginConfig } from '../../packages/plugin/src/config.mjs';

/** @satisfies { Plugin.Meta.Config } */
export default definePluginConfig({
  key: 'secret-proxy',
  port: 16808,
  version: '1.1.1',
  includeNotoSansFont: true,
  name: {
    en: 'Secret Proxy Plugin',
    ja: 'シークレットプロキシプラグイン',
    zh: '密钥代理插件',
    'zh-TW': '密鑰代理外掛',
    es: 'Plugin de Proxy de Secretos',
    'pt-BR': 'Plugin de Proxy de Segredos',
    th: 'ปลั๊กอินพร็อกซีความลับ',
    ms: 'Plugin Proksi Rahsia',
  },
  description: {
    en: 'Store API keys and auth headers securely via kintone proxy config and call external APIs safely through window.ribbitSecretProxy.',
    ja: 'APIキーや認証ヘッダーを秘匿保存し、window.ribbitSecretProxy から安全に外部APIを呼び出せる開発者向けプラグインです。',
    zh: '通过 kintone 代理配置安全保存 API 密钥与认证头，并通过 window.ribbitSecretProxy 安全调用外部 API。',
    'zh-TW':
      '透過 kintone 代理設定安全保存 API 金鑰與驗證標頭，並透過 window.ribbitSecretProxy 安全呼叫外部 API。',
    es: 'Guarda claves API y encabezados de autenticación de forma segura mediante la configuración de proxy de kintone y llama a APIs externas con window.ribbitSecretProxy.',
    'pt-BR':
      'Armazene chaves de API e cabeçalhos de autenticação com segurança via configuração de proxy do kintone e chame APIs externas por meio de window.ribbitSecretProxy.',
    th: 'จัดเก็บคีย์ API และเฮดเดอร์การยืนยันตัวตนอย่างปลอดภัยผ่านการตั้งค่าพร็อกซีของ kintone และเรียกใช้ API ภายนอกผ่าน window.ribbitSecretProxy',
    ms: 'Simpan kunci API dan pengepala pengesahan dengan selamat melalui konfigurasi proksi kintone dan panggil API luaran melalui window.ribbitSecretProxy.',
  },
});
