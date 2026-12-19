declare namespace Plugin {
  namespace Meta {
    type Env = 'dev' | 'prod' | 'standalone';

    /**
     * 言語ごとのテキスト
     *
     * kintone のマニフェストの仕様上、英語 (`en`) のみ必須で、その他の言語は任意です
     */
    type LocalizedText = Pick<Locales, 'en'> & Partial<Locales>;

    type Manifest = {
      type: 'APP';
      manifest_version: 1;
      version: number | string;
      /**
       * プラグインの名前 (各言語1文字以上64文字以下)
       *
       * インストール時、プラグイン一覧画面で表示されます
       */
      name: LocalizedText;
      /**
       * プラグインの説明 (各言語1文字以上200文字以下)
       *
       * インストール時、プラグイン一覧画面で表示されます
       */
      description?: LocalizedText;
      icon: string;
      /** プラグインのWebサイトのURL (`name` に存在する言語のみ指定できます) */
      homepage_url?: Partial<Locales>;
      desktop?: Partial<Resources>;
      mobile?: Partial<Resources>;
      config?: Partial<Resources> & {
        /** ファイルの種類 (js/css/html) をキーとする設定画面用カスタマイズファイルと設定情報 */
        html?: string;
        /**
         * 設定画面で設定必須とするパラメータの配列
         *
         * ASCIIで1文字以上64文字以下
         */
        required_params?: string[];
      };
    };

    /**
     * プラグイン設定ファイル (`plugin.config.mjs`) の型定義
     */
    type Config = {
      /** 一意となるプラグインID */
      id: string;
      /** 配布キー（CDN パスに使用） */
      key?: string;
      /**
       * プラグインのバージョン
       * この設定ファイルの互換性の管理に使用されます
       */
      version?: 1;
      /**
       * プラグインのmanifest.jsonの設定
       *
       * `base`プロパティを基準として、環境ごとに`dev`、`prod`、`standalone`のプロパティを上書きする形でマージされます
       */
      manifest: {
        /** プラグインの基本設定 */
        base: Manifest;
        /** 開発環境のmanifest.json */
        dev?: Partial<Manifest>;
        /** 本番環境のmanifest.json */
        prod?: Partial<Manifest>;
        /** スタンドアロン環境のmanifest.json */
        standalone?: Partial<Manifest>;
      };
      pluginReleasePageUrl?: string;
      /**
       * プラグインのZIPファイルのURL
       *
       * このURLが設定されている場合、ユーザーはプラグイン設定画面から、ZIPファイルをダウンロードしてインストールできます
       */
      zipFileUrl?: string;
      inquiriesPageUrl?: string;
      promotionPageUrl?: string;
      bannerPageUrl?: string;
      config_params?: Record<string, any>;
      server?: K2.ServerConfig;
      tailwind?: {
        /** CSSファイルのパス */
        css?: string | { config: string; desktop: string };
      };
    };
  }

  /** @see {@link K2.Locales} */
  type Locales = K2.Locales;

  /** @see {@link K2.Resources} */
  type Resources = K2.Resources;
}
