// @ts-check

/**
 * Tailwind CSS v4 の出力を、Shadow Root の中で使える形に変換する PostCSS プラグイン。
 * Tailwind（@tailwindcss/postcss）の後に置いて使う。
 *
 * 1. `@layer properties` の中の `@supports` を外す
 *    Tailwind は shadow / ring / translate / gradient などの変数の初期値を `@property` で登録し、
 *    `@property` に対応していないブラウザ向けのフォールバックだけを `@supports` で包んで出力する。
 *    Shadow Root の中では `@property` が無視されるため、フォールバックを常に適用する。
 * 2. `@property` を取り除く（Shadow Root の中では効かないため）
 * 3. rem を px に変換する
 *    rem は外側の html の font-size に左右される。kintone や顧客のカスタマイズが html の font-size を
 *    変えても見た目が変わらないよう、ブラウザ既定の 16px を基準に px に置き換える。
 *
 * document.head に `@property` を注入する回避策は使わない。ページ全体を汚し、
 * 顧客側の Tailwind v3 と衝突した実例があるため。
 *
 * この変換は Tailwind が出力する CSS の構造に依存するため、Tailwind の更新時はテストと見た目を確認すること。
 */

/** rem の値（前が英数字・ハイフン・ドットでない数値 + rem） */
const REM_PATTERN = /(?<![\w.-])(-?(?:\d+\.?\d*|\.\d+))rem\b/g;
/** 条件の中の rem を変換する at-rule */
const AT_RULES_WITH_LENGTH_CONDITIONS = new Set(['media', 'container']);
/** 小数の桁数（px） */
const PX_FRACTION_DIGITS = 4;

/**
 * @param {string} value
 * @param {number} rootFontSize
 * @returns {string}
 */
const convertRemToPx = (value, rootFontSize) => {
  if (!value.includes('rem')) {
    return value;
  }
  return value.replace(REM_PATTERN, (_, amount) => {
    const px = Number((Number(amount) * rootFontSize).toFixed(PX_FRACTION_DIGITS));
    return `${px}px`;
  });
};

/**
 * 文字列リテラル（"..." / '...'）の外だけを変換する。content: "2rem" のような値を壊さないため。
 * @param {string} value
 * @param {number} rootFontSize
 * @returns {string}
 */
const convertRemToPxOutsideStrings = (value, rootFontSize) =>
  value
    .split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/)
    .map((part, index) => (index % 2 === 1 ? part : convertRemToPx(part, rootFontSize)))
    .join('');

/**
 * @typedef {object} TailwindShadowDomOptions
 * @property {number} [rootFontSize] rem を px に変換するときの基準（既定: 16）
 */

/**
 * @param {TailwindShadowDomOptions} [options]
 * @returns {import('postcss').Plugin}
 */
const tailwindShadowDom = (options = {}) => {
  const rootFontSize = options.rootFontSize ?? 16;
  return {
    postcssPlugin: 'tailwind-shadow-dom',
    // Tailwind の変換（Once）がすべて終わってから処理する
    OnceExit(root) {
      root.walkAtRules('property', (rule) => {
        rule.remove();
      });
      root.walkAtRules('layer', (layer) => {
        if (layer.params.trim() !== 'properties' || !layer.nodes) {
          return;
        }
        layer.walkAtRules('supports', (supports) => {
          supports.replaceWith(supports.nodes ?? []);
        });
      });
      root.walkDecls((decl) => {
        decl.value = convertRemToPxOutsideStrings(decl.value, rootFontSize);
      });
      root.walkAtRules((rule) => {
        if (AT_RULES_WITH_LENGTH_CONDITIONS.has(rule.name)) {
          rule.params = convertRemToPx(rule.params, rootFontSize);
        }
      });
    },
  };
};
tailwindShadowDom.postcss = true;

export default tailwindShadowDom;
