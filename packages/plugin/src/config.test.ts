import { describe, expect, it } from 'vitest';
import { definePluginConfig } from './config.mjs';

describe('definePluginConfig', () => {
  const baseOptions = {
    key: 'sample-plugin',
    port: 16800,
    version: '1.2.3',
    name: { ja: 'サンプル', en: 'Sample' },
    description: { ja: '説明', en: 'Description' },
  } as const;

  it('既定値で base / prod / standalone の 3 種マニフェストを生成し、standalone に外部 URL を含めない', () => {
    const cfg = definePluginConfig(baseOptions);

    expect(cfg.id).toBe('ribbit-kintone-plugin-sample-plugin');
    expect(cfg.key).toBe('sample-plugin');
    expect(cfg.server.port).toBe(16800);
    expect(cfg.manifest.base.manifest_version).toBe(1);
    expect(cfg.manifest.base.version).toBe('1.2.3');
    expect(cfg.manifest.base.icon).toBe('icon.png');
    expect(cfg.manifest.base.homepage_url).toEqual({
      ja: 'https://konomi.app',
      en: 'https://konomi.app',
    });

    // prod は CDN URL を持つ
    expect(cfg.manifest.prod.desktop.js).toEqual([
      'https://kintone-plugin.konomi.app/common/desktop.js',
      'https://kintone-plugin.konomi.app/sample-plugin/desktop.js',
    ]);
    expect(cfg.manifest.prod.mobile?.js).toEqual(cfg.manifest.prod.desktop.js);
    expect(cfg.manifest.prod.config.css).toEqual([
      'https://kintone-plugin.konomi.app/common/fonts/noto-sans-jp.css',
      'https://kintone-plugin.konomi.app/common/config.css',
      'https://kintone-plugin.konomi.app/sample-plugin/config.css',
    ]);

    // standalone には https:// URL が一切含まれない
    expect(JSON.stringify(cfg.manifest.standalone)).not.toContain('https://');
    expect(cfg.manifest.standalone.mobile).toEqual({ js: ['desktop.js'], css: ['desktop.css'] });
  });

  it('cdnBaseUrl 末尾スラッシュ正規化・includeMobile: false・includeNotoSansFont: false を反映する', () => {
    const cfg = definePluginConfig({
      ...baseOptions,
      cdnBaseUrl: 'https://cdn.example.com///',
      includeMobile: false,
      includeNotoSansFont: false,
      homepageLocales: ['ja', 'en', 'zh'],
      homepageUrl: 'https://example.com',
      requiredParams: ['apiKey'],
      icon: 'icon-custom.png',
    });

    expect(cfg.manifest.base.icon).toBe('icon-custom.png');
    expect(cfg.manifest.base.homepage_url).toEqual({
      ja: 'https://example.com',
      en: 'https://example.com',
      zh: 'https://example.com',
    });
    expect(cfg.manifest.base.config.required_params).toEqual(['apiKey']);
    expect('mobile' in cfg.manifest.prod).toBe(false);
    expect('mobile' in cfg.manifest.standalone).toBe(false);

    // includeNotoSansFont: false を明示すると Noto Sans JP フォント CSS が除外される
    expect(cfg.manifest.prod.config.css).toEqual([
      'https://cdn.example.com/common/config.css',
      'https://cdn.example.com/sample-plugin/config.css',
    ]);
    expect(JSON.stringify(cfg.manifest.base)).not.toContain('noto-sans-jp.css');
    expect(JSON.stringify(cfg.manifest.standalone)).not.toContain('https://');
  });
});
