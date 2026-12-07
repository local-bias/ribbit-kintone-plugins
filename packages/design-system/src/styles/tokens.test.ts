import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const stylesDir = dirname(fileURLToPath(import.meta.url));
const tokensCss = readFileSync(join(stylesDir, 'tokens.css'), 'utf8');
const themeCss = readFileSync(join(stylesDir, 'theme.css'), 'utf8');
const componentsCss = readFileSync(join(stylesDir, 'components.css'), 'utf8');

const stripCssComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('@repo/design-system CSS 規約検証', () => {
  it('tokens.css は rem を一切使わず px 基準で定義されている', () => {
    expect(stripCssComments(tokensCss)).not.toMatch(/\b\d+(?:\.\d+)?rem\b/);
    expect(stripCssComments(componentsCss)).not.toMatch(/\b\d+(?:\.\d+)?rem\b/);
  });

  it('tokens.css のカスタムプロパティはすべて --rb- プレフィックスで名前空間化されている', () => {
    const customProps = [...stripCssComments(tokensCss).matchAll(/(--[\w-]+)\s*:/g)].map(
      ([, name]) => name
    );
    expect(customProps.length).toBeGreaterThan(20);
    for (const prop of customProps) {
      expect(prop).toMatch(/^--rb-/);
    }
  });

  it('tokens.css は外側 :root に依存せず :host で完結している', () => {
    const body = stripCssComments(tokensCss);
    expect(body).toContain(':host {');
    expect(body).not.toContain(':root');
  });

  it('theme.css は --color-*: initial により Tailwind デフォルトパレットを無効化している', () => {
    expect(themeCss).toContain('--color-*: initial;');
  });
});
