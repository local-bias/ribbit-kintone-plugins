import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// postcss.config.mjs（アプリの本番ビルドと同じ設定）で処理された CSS
import builtCss from './index.css?inline';

const stylesDir = dirname(fileURLToPath(import.meta.url));
const srcDir = join(stylesDir, '..');
const componentsDir = join(srcDir, 'components');
const componentsCss = readFileSync(join(stylesDir, 'components.css'), 'utf8');

const stripCssComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

const listSourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return listSourceFiles(path);
    }
    const isSource = /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);
    return isSource ? [path] : [];
  });

/**
 * `w-[120px]` / `text-[13.5px]` / `shadow-[0_0_0_3px_...]` のような、単位付きの数値を含む任意値。
 * Tailwind は `_` を空白として扱うため、単位の直後は `\b` ではなく「英字が続かない」で判定する。
 */
const ARBITRARY_LENGTH_PATTERN = /\[[^\]\s'"`]*?\d(?:\.\d+)?(?:px|rem)(?![a-zA-Z])[^\]\s'"`]*\]/g;

/** px の値（前が英数字・ドットでない数値 + px。`-8px` の `8px` も拾う） */
const PX_PATTERN = /(?<![\w.])(\d*\.?\d+)px(?![a-zA-Z])/g;

/** rem の値（`-0.25rem` の `0.25rem` も拾う） */
const REM_PATTERN = /(?<![\w.])\d*\.?\d+rem(?![a-zA-Z])/;

/** 生成 CSS から、セレクタに一致するルールの本文を取り出す */
const findRuleBodies = (css: string, selectorPattern: RegExp): string[] =>
  [...css.matchAll(new RegExp(`${selectorPattern.source}\\s*\\{([^}]*)\\}`, 'g'))].map(
    ([, body]) => body ?? ''
  );

describe('規約検査の正規表現', () => {
  it.each([
    'w-[120px]',
    'mt-[-4px]',
    'text-[13.5px]',
    'grid-cols-[120px_1fr]',
    'shadow-[0_0_0_3px_var(--rb-ring)]',
    'max-w-[calc(100vw-2rem)]',
  ])('単位付きの任意値 %s を検出する', (value) => {
    expect(value.match(ARBITRARY_LENGTH_PATTERN)).not.toBeNull();
  });

  it.each([
    'tracking-[0.02em]',
    'leading-[1.6]',
    'grid-cols-[--spacing(30)_1fr]',
    'w-(--rb-dialog-w-md)',
    'grid-cols-[auto_1fr]',
  ])('トークン・単位なし・em の任意値 %s は許可する', (value) => {
    expect(value.match(ARBITRARY_LENGTH_PATTERN)).toBeNull();
  });

  it('負の値の px / rem も検出する', () => {
    expect('translateY(-8px)'.match(PX_PATTERN)).toEqual(['8px']);
    expect('margin:-0.25rem').toMatch(REM_PATTERN);
    expect('--rb-input-px: 16px'.match(PX_PATTERN)).toEqual(['16px']);
  });
});

describe('@repo/design-system 寸法・文字サイズの規約', () => {
  it('コンポーネントの TSX は単位付きの任意値を書かず、トークンか余白スケールを使う', () => {
    const violations = listSourceFiles(componentsDir).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) =>
          [...line.matchAll(ARBITRARY_LENGTH_PATTERN)].map(
            ([value]) => `${relative(srcDir, file)}:${index + 1} ${value}`
          )
        )
    );

    expect(violations).toEqual([]);
  });

  it('@repo/plugin/design-system および @repo/design-system 採用全アプリの TSX は単位付きの任意値を書かない', () => {
    const repoRoot = join(stylesDir, '../../../..');
    const scanRoots: string[] = [];

    const pluginDsDir = join(repoRoot, 'packages/plugin/src/design-system');
    if (existsSync(pluginDsDir)) {
      scanRoots.push(pluginDsDir);
    }

    const appsDir = join(repoRoot, 'apps');
    if (existsSync(appsDir)) {
      for (const entry of readdirSync(appsDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const pkgPath = join(appsDir, entry.name, 'package.json');
        const appSrcDir = join(appsDir, entry.name, 'src');
        if (!existsSync(pkgPath) || !existsSync(appSrcDir)) continue;
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        if (
          pkg.dependencies?.['@repo/design-system'] ||
          pkg.devDependencies?.['@repo/design-system']
        ) {
          scanRoots.push(appSrcDir);
        }
      }
    }

    const violations = scanRoots.flatMap((root) =>
      listSourceFiles(root).flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, index) =>
            [...line.matchAll(ARBITRARY_LENGTH_PATTERN)].map(
              ([value]) => `${relative(repoRoot, file)}:${index + 1} ${value}`
            )
          )
      )
    );

    expect(violations).toEqual([]);
  });

  it('index.css の @source パスがすべて実在する', () => {
    const indexCss = readFileSync(join(stylesDir, 'index.css'), 'utf8');
    const sources = [...stripCssComments(indexCss).matchAll(/@source\s+["']([^"']+)["']/g)].map(
      ([, target]) => target ?? ''
    );

    expect(sources.length).toBeGreaterThan(0);
    const missing = sources.filter((target) => !existsSync(join(stylesDir, target)));
    expect(missing).toEqual([]);
  });

  it('components.css の px は 1px の罫線だけで、余白・寸法は --spacing() かトークンを使う', () => {
    const pxValues = [...stripCssComments(componentsCss).matchAll(PX_PATTERN)].map(
      ([value]) => value
    );

    expect(pxValues.length).toBeGreaterThan(0);
    expect(pxValues.filter((value) => value !== '1px')).toEqual([]);
  });

  it('components.css の font-size は --rb-font-size-* トークンだけを参照する', () => {
    const fontSizes = [...stripCssComments(componentsCss).matchAll(/font-size:\s*([^;]+);/g)].map(
      ([, value]) => value?.trim()
    );

    expect(fontSizes.length).toBeGreaterThan(0);
    for (const value of fontSizes) {
      expect(value).toMatch(/^var\(--rb-font-size-[\w-]+\)$/);
    }
  });
});

describe('@repo/design-system 生成 CSS（本番と同じ PostCSS 設定）', () => {
  it('rem を含まない（外側 html の font-size の影響を受けない）', () => {
    expect(builtCss.length).toBeGreaterThan(0);
    // `.max-w-\[calc\(100vw-2rem\)\]` のようにクラス名（セレクタ）に残る文字列は値ではないため除外する
    const withoutArbitrarySelectors = builtCss.replace(/\\\[[^\s{]*?\\\]/g, '');
    expect(withoutArbitrarySelectors).not.toMatch(REM_PATTERN);
  });

  it('余白ユーティリティは --rb-space-unit を基準にし、Tailwind 既定の --spacing（0.25rem）を使わない', () => {
    const spacingValues = [...builtCss.matchAll(/--spacing\s*:\s*([^;]+);/g)].map(([, value]) =>
      value?.trim()
    );
    for (const value of spacingValues) {
      expect(value).toBe('var(--rb-space-unit)');
    }
    const gapBodies = findRuleBodies(builtCss, /\.gap-2/);
    expect(gapBodies).toHaveLength(1);
    expect(gapBodies[0]).toContain('calc(var(--rb-space-unit) * 2)');
  });

  it('文字サイズユーティリティは --rb-font-size-* だけを参照する（Tailwind 既定の text-xs 等は無効）', () => {
    // テーマ由来の `text-<名前>` が対象。`text-[13px]` のような任意値は TSX 側の規約テストで禁止している
    // （テスト時のビルドは AGENTS.md 等の記述例も走査するため、任意値は生成 CSS に現れうる）
    const fontSizeRules = [
      ...builtCss.matchAll(/\.text-([\w\\.-]+)\s*\{\s*font-size:\s*([^;]+);/g),
    ].map(([, name, value]) => ({ name, value: value?.trim() }));

    expect(fontSizeRules.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['2xs', 'xs', 'sm', 'md', 'lg'])
    );
    for (const { name, value } of fontSizeRules) {
      expect({ name, value }).toEqual({ name, value: `var(--rb-font-size-${name})` });
    }
  });

  it('角丸ユーティリティは Tailwind 既定の数値スケールを持たない', () => {
    expect(builtCss).not.toMatch(/\.rounded-(xs|sm|md|lg|xl|2xl|3xl|4xl)\b/);
    expect(builtCss).not.toMatch(/border-radius:\s*\d*\.?\d+(px|rem)/);
  });
});
