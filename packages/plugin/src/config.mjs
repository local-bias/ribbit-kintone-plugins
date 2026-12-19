// @ts-check
import { URL_HOMEPAGE, URL_PLUGIN_CDN, URL_RELEASE_PAGE } from '../../constants/src/url.mjs';

const DEFAULT_HOMEPAGE_URL = URL_HOMEPAGE;
const DEFAULT_CDN_BASE_URL = URL_PLUGIN_CDN;
const DEFAULT_RELEASE_PAGE_URL = URL_RELEASE_PAGE;
const DEFAULT_HOMEPAGE_LOCALES = ['ja', 'en'];
const NOTO_SANS_JP_CSS = 'common/fonts/noto-sans-jp.css';

/**
 * 共通の kintone プラグイン設定オブジェクト（plugin.config.mjs）を生成する。
 *
 * 素の Node.js ESM（`@repo/k2` / `scripts/release/*` / `scripts/oss-sync/*`）と
 * RSBuild / TypeScript の双方からそのまま import できるよう純粋な ESM として実装している。
 *
 * @template {import('./config.d.ts').LocalizedText} const TName
 * @template {import('./config.d.ts').LocalizedText} const TDescription
 * @template {import('./config.d.ts').LocaleKey} [THomepageLocale='ja' | 'en']
 * @param {import('./config.d.ts').DefinePluginConfigOptions<TName, TDescription, THomepageLocale>} options
 * @returns {import('./config.d.ts').DefinedPluginConfig<TName, TDescription, THomepageLocale>}
 */
export function definePluginConfig(options) {
  const {
    key,
    port,
    version,
    name,
    description,
    icon = 'icon.png',
    id = `ribbit-kintone-plugin-${key}`,
    pluginReleasePageUrl = DEFAULT_RELEASE_PAGE_URL,
    homepageUrl = DEFAULT_HOMEPAGE_URL,
    homepageLocales = /** @type {readonly THomepageLocale[]} */ (
      /** @type {readonly unknown[]} */ (DEFAULT_HOMEPAGE_LOCALES)
    ),
    cdnBaseUrl = DEFAULT_CDN_BASE_URL,
    includeMobile = true,
    includeNotoSansFont = false,
    requiredParams = [],
  } = options;

  const homepage_url = /** @type {Record<THomepageLocale, string>} */ ({});
  for (const locale of homepageLocales) {
    homepage_url[locale] = homepageUrl;
  }

  const normalizedCdnBaseUrl = cdnBaseUrl.replace(/\/+$/, '');

  const desktopProd = {
    js: [`${normalizedCdnBaseUrl}/common/desktop.js`, `${normalizedCdnBaseUrl}/${key}/desktop.js`],
    css: [
      `${normalizedCdnBaseUrl}/common/desktop.css`,
      `${normalizedCdnBaseUrl}/${key}/desktop.css`,
    ],
  };

  const configCss = includeNotoSansFont
    ? [
        `${normalizedCdnBaseUrl}/${NOTO_SANS_JP_CSS}`,
        `${normalizedCdnBaseUrl}/common/config.css`,
        `${normalizedCdnBaseUrl}/${key}/config.css`,
      ]
    : [`${normalizedCdnBaseUrl}/common/config.css`, `${normalizedCdnBaseUrl}/${key}/config.css`];

  const prod = {
    desktop: desktopProd,
    ...(includeMobile
      ? {
          mobile: {
            js: [...desktopProd.js],
            css: [...desktopProd.css],
          },
        }
      : {}),
    config: {
      js: [`${normalizedCdnBaseUrl}/common/config.js`, `${normalizedCdnBaseUrl}/${key}/config.js`],
      css: configCss,
    },
  };

  const standalone = {
    desktop: { js: ['desktop.js'], css: ['desktop.css'] },
    ...(includeMobile ? { mobile: { js: ['desktop.js'], css: ['desktop.css'] } } : {}),
    config: { js: ['config.js'], css: ['config.css'] },
  };

  return {
    id,
    key,
    pluginReleasePageUrl,
    server: {
      port,
    },
    manifest: {
      base: {
        manifest_version: 1,
        version,
        type: 'APP',
        name,
        description,
        icon,
        homepage_url,
        config: {
          html: 'config.html',
          required_params: [...requiredParams],
        },
      },
      prod,
      standalone,
    },
  };
}
