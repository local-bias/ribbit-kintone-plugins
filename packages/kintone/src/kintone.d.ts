/**
 * kintone グローバルオブジェクトの型定義
 *
 * このファイルは、kintone プラグイン開発に必要な最小限の型定義を提供します。
 * 完全な型定義は @kintone/dts-gen を使用してください。
 */

declare global {
  namespace kintone {
    const $PLUGIN_ID: string;

    function getLoginUser(): {
      id: string;
      code: string;
      name: string;
      email: string;
      url: string;
      employeeNumber: string;
      phone: string;
      mobilePhone: string;
      extensionNumber: string;
      timezone: string;
      isGuest: boolean;
      language: string;
    } | null;

    namespace plugin {
      namespace app {
        function proxy(
          pluginId: string,
          url: string,
          method: 'GET' | 'POST' | 'PUT' | 'DELETE',
          headers: Record<string, string>,
          body: unknown
        ): Promise<[string, number]>;

        function setProxyConfig(
          url: string,
          method: 'GET' | 'POST' | 'PUT' | 'DELETE',
          headers: Record<string, string>,
          data: unknown
        ): void;
      }
    }
  }
}

export {};
