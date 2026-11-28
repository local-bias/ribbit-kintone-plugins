// @ts-check
/**
 * rsbuild（k2）が CSS を処理するときに読み込む PostCSS の設定。
 * 設定画面（src/styles/config.css?inline）と一覧（src/styles/desktop.css?inline）の Tailwind を、
 * Shadow Root で使える形にしてそれぞれ config.js / desktop.js に同梱する。
 */

import tailwindShadowDom from '@repo/tailwindcss/postcss-shadow-dom.mjs';
import tailwindcss from '@tailwindcss/postcss';

export default {
  plugins: [tailwindcss(), tailwindShadowDom()],
};
