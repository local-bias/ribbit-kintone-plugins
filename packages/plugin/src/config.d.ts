export type LocalizedText = {
  en: string;
  ja: string;
  zh?: string;
  'zh-TW'?: string;
  es?: string;
  'pt-BR'?: string;
  th?: string;
  ms?: string;
};

export type LocaleKey = keyof LocalizedText;

export type AssetEntry = {
  js: string[];
  css: string[];
};

export type DefinePluginConfigOptions<
  TName extends LocalizedText = LocalizedText,
  TDescription extends LocalizedText = LocalizedText,
  THomepageLocale extends LocaleKey = 'ja' | 'en',
> = {
  /** プラグイン識別キー（CDN パス・既定のプラグイン ID に使用） */
  key: string;
  /** ローカル開発サーバーのポート番号 */
  port: number;
  /** package.json と一致させるプラグインバージョン */
  version: string;
  /** 各言語のプラグイン名 */
  name: TName;
  /** 各言語のプラグイン説明 */
  description: TDescription;
  /** アイコンファイル名（既定: 'icon.png'） */
  icon?: string;
  /** プラグイン ID（既定: `ribbit-kintone-plugin-${key}`） */
  id?: string;
  /** リリースページ URL（既定: 'https://ribbit.konomi.app/kintone-plugin/'） */
  pluginReleasePageUrl?: string;
  /** ホームページ URL（既定: 'https://konomi.app'） */
  homepageUrl?: string;
  /** homepage_url に含めるロケール一覧（既定: ['ja', 'en']） */
  homepageLocales?: readonly THomepageLocale[];
  /** CDN ベース URL（既定: 'https://kintone-plugin.konomi.app'） */
  cdnBaseUrl?: string;
  /** モバイル用アセットを含めるか（既定: true） */
  includeMobile?: boolean;
  /** 設定画面に Noto Sans JP ウェブフォント CSS を含めるか（既定: false） */
  includeNotoSansFont?: boolean;
  /** manifest.base.config.required_params（既定: []） */
  requiredParams?: readonly string[];
};

export type DefinedPluginConfig<
  TName extends LocalizedText = LocalizedText,
  TDescription extends LocalizedText = LocalizedText,
  THomepageLocale extends LocaleKey = 'ja' | 'en',
> = {
  readonly id: string;
  readonly key: string;
  readonly pluginReleasePageUrl: string;
  readonly server: {
    readonly port: number;
  };
  readonly manifest: {
    readonly base: {
      readonly manifest_version: 1;
      readonly version: string;
      readonly type: 'APP';
      readonly name: TName;
      readonly description: TDescription;
      readonly icon: string;
      readonly homepage_url: Readonly<Record<THomepageLocale, string>>;
      readonly config: {
        readonly html: 'config.html';
        readonly required_params: string[];
      };
    };
    readonly prod: {
      readonly desktop: AssetEntry;
      readonly mobile?: AssetEntry;
      readonly config: AssetEntry;
    };
    readonly standalone: {
      readonly desktop: AssetEntry;
      readonly mobile?: AssetEntry;
      readonly config: AssetEntry;
    };
  };
};

export declare function definePluginConfig<
  const TName extends LocalizedText,
  const TDescription extends LocalizedText,
  const THomepageLocale extends LocaleKey = 'ja' | 'en',
>(
  options: DefinePluginConfigOptions<TName, TDescription, THomepageLocale>
): DefinedPluginConfig<TName, TDescription, THomepageLocale>;
