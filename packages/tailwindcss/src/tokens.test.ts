import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import tailwindShadowDom from './postcss-shadow-dom.mjs';

const compileTailwind = async (source: string, withShadowDom = false): Promise<string> => {
  const { default: tailwindcss } = await import('@tailwindcss/postcss');
  const from = fileURLToPath(new URL('./fixture.css', import.meta.url));
  const plugins = withShadowDom ? [tailwindcss(), tailwindShadowDom()] : [tailwindcss()];
  const result = await postcss(plugins).process(source, { from });
  return result.css;
};

describe('tokens.css', () => {
  it('単体インポートで --🐸* トークンが @layer theme の :root と .dark に出力される', async () => {
    const css = await compileTailwind('@import "./tokens.css";');

    expect(css).toContain('@layer theme');
    expect(css).toMatch(/:root\s*\{[^}]*--🐸spacing:\s*4px/);
    expect(css).toMatch(/:root\s*\{[^}]*--🐸radius:\s*10px/);
    expect(css).toMatch(/:root\s*\{[^}]*--🐸primary:\s*oklch\(/);
    expect(css).toMatch(/\.dark\s*\{[^}]*--🐸background:\s*oklch\(/);
    // Shadow DOM で外側（CDN の common/*.css や .dark）からの継承を覆い隠さないよう :host は使わない
    expect(css).not.toContain(':host');
  }, 30_000);

  it('config.css / desktop.css 経由でも --🐸* トークン定義が出力に含まれる', async () => {
    const configCss = await compileTailwind(`
      @layer theme, base, components, utilities;
      @import "tailwindcss/theme.css" layer(theme);
      @import "tailwindcss/utilities.css" layer(utilities);
      @import "./config.css";
      @source inline("p-4 bg-background text-foreground rounded-md");
    `);
    const desktopCss = await compileTailwind(`
      @layer theme, base, components, utilities;
      @import "tailwindcss/theme.css" layer(theme) prefix(rad);
      @import "tailwindcss/utilities.css" layer(utilities);
      @import "./desktop.css";
      @source inline("rad:p-4 rad:bg-primary rad:text-primary-foreground");
    `);

    for (const css of [configCss, desktopCss]) {
      expect(css).toContain('--🐸spacing: 4px');
      expect(css).toContain('--🐸radius: 10px');
      expect(css).toContain('--🐸primary:');
      expect(css).toContain('.dark');
    }
  }, 30_000);

  it('Shadow DOM 向け PostCSS 変換を通してもトークン定義が壊れず :host に定義されない', async () => {
    const css = await compileTailwind(
      `
        @layer theme, base, components, utilities;
        @import "tailwindcss/theme.css" layer(theme);
        @import "tailwindcss/utilities.css" layer(utilities);
        @import "./config.css";
        @source inline("p-4 bg-background text-foreground");
      `,
      true
    );

    expect(css).toContain('--🐸spacing: 4px');
    expect(css).not.toMatch(/:host[^{]*\{[^}]*--🐸[\w-]+\s*:/);
  }, 30_000);
});
