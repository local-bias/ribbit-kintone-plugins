import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import tailwindShadowDom from './postcss-shadow-dom.mjs';

const run = async (css: string, options?: { rootFontSize?: number }): Promise<string> =>
  (await postcss([tailwindShadowDom(options)]).process(css, { from: undefined })).css;

/** 空白の違いを無視して比べる */
const normalize = (css: string): string => css.replace(/\s+/g, ' ').trim();

describe('tailwindShadowDom', () => {
  it('@layer properties の中の @supports を外し、初期値をいつでも適用する', async () => {
    const css = `
      @layer properties {
        @supports ((-webkit-hyphens: none) and (not (margin-trim: block))) {
          *, ::before, ::after, ::backdrop { --tw-shadow: 0 0 #0000; }
        }
      }`;

    expect(normalize(await run(css))).toBe(
      '@layer properties { *, ::before, ::after, ::backdrop { --tw-shadow: 0 0 #0000; } }'
    );
  });

  it('@layer properties の外の @supports は残す', async () => {
    const css = `
      @layer utilities {
        @supports (color: color-mix(in lab, red, red)) { .a { color: red; } }
      }`;

    expect(normalize(await run(css))).toBe(
      '@layer utilities { @supports (color: color-mix(in lab, red, red)) { .a { color: red; } } }'
    );
  });

  it('@property を取り除く（Shadow Root の中では無視されるため）', async () => {
    const css = `
      @property --tw-shadow { syntax: "*"; inherits: false; initial-value: 0 0 #0000; }
      .a { color: red; }`;

    expect(normalize(await run(css))).toBe('.a { color: red; }');
  });

  it('宣言の値の rem を px に変換する', async () => {
    const css = '.a { padding: 0.25rem 1rem; margin: calc(var(--spacing) * -1.5rem); }';

    expect(normalize(await run(css))).toBe(
      '.a { padding: 4px 16px; margin: calc(var(--spacing) * -24px); }'
    );
  });

  it('テーマ変数（カスタムプロパティ）の rem も px に変換する', async () => {
    const css = ':root, :host { --text-sm: 0.875rem; --spacing: .25rem; }';

    expect(normalize(await run(css))).toBe(':root, :host { --text-sm: 14px; --spacing: 4px; }');
  });

  it('@media と @container の条件の rem も px に変換する', async () => {
    const css =
      '@media (width >= 40rem) { .a { color: red; } } @container (width >= 20rem) { .b { color: red; } }';

    expect(normalize(await run(css))).toBe(
      '@media (width >= 640px) { .a { color: red; } } @container (width >= 320px) { .b { color: red; } }'
    );
  });

  it('rem で終わる単語や、数値でないものは変換しない', async () => {
    const css = '.a { font-family: "Lorem"; content: "2rem"; animation-name: rem; }';

    expect(normalize(await run(css))).toBe(
      '.a { font-family: "Lorem"; content: "2rem"; animation-name: rem; }'
    );
  });

  it('基準のフォントサイズを変えられる', async () => {
    expect(normalize(await run('.a { padding: 1rem; }', { rootFontSize: 10 }))).toBe(
      '.a { padding: 10px; }'
    );
  });

  it('割り切れない値は小数第4位までで丸める', async () => {
    expect(normalize(await run('.a { width: 0.3333333rem; }'))).toBe('.a { width: 5.3333px; }');
  });
});

/**
 * 実際の Tailwind の出力を通す。Tailwind の更新で出力の構造が変わり、
 * 変換が効かなくなったとき（shadow / ring / gradient などが Shadow Root の中で壊れる）に気付けるようにする。
 */
describe('tailwindShadowDom（実際の Tailwind の出力）', () => {
  const compile = async (): Promise<string> => {
    const { default: tailwindcss } = await import('@tailwindcss/postcss');
    const source = `
      @import "tailwindcss";
      @source inline("shadow-md ring-2 translate-x-4 bg-linear-to-r from-red-500 border-dashed text-sm p-4 md:flex");
    `;
    // @import "tailwindcss" をこのパッケージの依存から解決させる
    const from = fileURLToPath(new URL('./fixture.css', import.meta.url));
    const result = await postcss([tailwindcss(), tailwindShadowDom()]).process(source, { from });
    return result.css;
  };

  it('@property と rem が残らず、変数の初期値が @supports に包まれずに入る', async () => {
    const css = await compile();
    const propertiesLayer = css.slice(css.indexOf('@layer properties {'));

    expect(css).not.toMatch(/@property/);
    expect(css).not.toMatch(/\d(\.\d+)?rem\b/);
    expect(propertiesLayer).toMatch(/^@layer properties \{\s*\*, ::before, ::after, ::backdrop \{/);
    expect(propertiesLayer).toMatch(/--tw-shadow:/);
  }, 30_000);
});
