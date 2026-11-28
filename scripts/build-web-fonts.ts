/**
 * プラグインの設定画面で使うウェブフォント（Noto Sans JP）を、CDN に置く形で public/common/fonts に出力する。
 *
 * - public/common/fonts/noto-sans-jp.css
 *   @font-face だけを書いた CSS。各プラグインのマニフェストで設定画面に読み込む。
 *   ファミリー名を独自の名前に書き換え、Shadow Root の中で指定したときだけ当たるようにする
 * - public/common/fonts/noto-sans-jp/<バージョン>/*.woff2, LICENSE
 *   文字の範囲ごとに分かれたフォントファイル。ページで使われた文字の範囲のものだけが読み込まれる。
 *   バージョンごとにディレクトリを分けているので、CDN で長くキャッシュできる
 *
 * CDN（assets-pages）の public/_headers に、次の設定が必要。
 * フォントファイルは別のオリジン（kintone）から CORS で読み込まれるため、
 * Access-Control-Allow-Origin が無いとブラウザに拒否され、何も表示されずにシステムフォントに戻る。
 *
 *   /common/fonts/*
 *     Access-Control-Allow-Origin: *
 *
 *   /common/fonts/noto-sans-jp/*
 *     Cache-Control: public, max-age=31536000, immutable
 */
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { PLUGIN_CONFIG_FONT_FAMILY } from '../packages/shadow-dom/src/web-font';

const PACKAGE_NAME = '@fontsource-variable/noto-sans-jp';
/** Fontsource の CSS に書かれているファミリー名 */
const SOURCE_FONT_FAMILY = 'Noto Sans JP Variable';
const FONT_NAME = 'noto-sans-jp';
const OUTPUT_DIR = join(process.cwd(), 'public', 'common', 'fonts');

const FONT_FACE_PATTERN = /@font-face\s*\{/g;
const FONT_FAMILY_DECLARATION = `font-family: '${SOURCE_FONT_FAMILY}';`;
const URL_PATTERN = /url\(\.\/files\/([\w.-]+\.woff2)\)/g;

interface FontPackage {
  dir: string;
  version: string;
}

async function resolveFontPackage(): Promise<FontPackage> {
  const require = createRequire(join(process.cwd(), 'package.json'));
  const packageJsonPath = require.resolve(`${PACKAGE_NAME}/package.json`);
  const { version } = JSON.parse(await readFile(packageJsonPath, 'utf8')) as { version: string };
  return { dir: dirname(packageJsonPath), version };
}

/** 置き換えた回数が想定と違えば止める（Fontsource の CSS の書き方が変わったときに気付けるように） */
function replaceExactly(
  source: string,
  search: string,
  replacement: string,
  count: number
): string {
  const actual = source.split(search).length - 1;
  if (actual !== count) {
    throw new Error(`"${search}" が ${count} 個あるはずが、${actual} 個だった`);
  }
  return source.split(search).join(replacement);
}

interface TransformedCss {
  css: string;
  files: string[];
}

function transformCss(source: string, version: string): TransformedCss {
  const faceCount = source.match(FONT_FACE_PATTERN)?.length ?? 0;
  if (faceCount === 0) {
    throw new Error('@font-face が見つからない');
  }
  const files = [...source.matchAll(URL_PATTERN)].flatMap(([, file]) => (file ? [file] : []));
  if (files.length !== faceCount) {
    throw new Error(`woff2 の参照が ${faceCount} 個あるはずが、${files.length} 個だった`);
  }

  const renamed = replaceExactly(
    source,
    FONT_FAMILY_DECLARATION,
    `font-family: '${PLUGIN_CONFIG_FONT_FAMILY}';`,
    faceCount
  );
  const relocated = replaceExactly(
    renamed,
    'url(./files/',
    `url(./${FONT_NAME}/${version}/`,
    faceCount
  );
  const header = [
    '/*!',
    ` * Noto Sans JP（${PACKAGE_NAME}@${version}）`,
    ` * SIL Open Font License 1.1: ./${FONT_NAME}/${version}/LICENSE`,
    ' *',
    ` * kintone プラグインの設定画面（Shadow Root の中）で使う。ファミリー名は "${PLUGIN_CONFIG_FONT_FAMILY}"`,
    ' * このファイルは scripts/build-web-fonts.ts で出力している',
    ' */',
  ].join('\n');
  return { css: `${header}\n${relocated}`, files };
}

async function main() {
  const { dir, version } = await resolveFontPackage();
  const source = await readFile(join(dir, 'wght.css'), 'utf8');
  const { css, files } = transformCss(source, version);

  const fontDir = join(OUTPUT_DIR, FONT_NAME);
  const versionDir = join(fontDir, version);
  // 以前のバージョンのファイルを残さない（public はビルドの出力先）
  await rm(fontDir, { recursive: true, force: true });
  await mkdir(versionDir, { recursive: true });

  await Promise.all([
    ...files.map((file) => copyFile(join(dir, 'files', file), join(versionDir, file))),
    copyFile(join(dir, 'LICENSE'), join(versionDir, 'LICENSE')),
    writeFile(join(OUTPUT_DIR, `${FONT_NAME}.css`), css),
  ]);
  console.log(`🔤 Web fonts have been copied: ${FONT_NAME}@${version} (${files.length} files)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
