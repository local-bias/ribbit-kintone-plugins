// @ts-check
/**
 * rsbuild（k2）が CSS を処理するときに読み込む PostCSS の設定。
 * 設定画面の Tailwind（src/styles/config.css?inline）を、Shadow Root で使える形にして config.js に同梱する。
 */

import tailwindShadowDom from '@repo/tailwindcss/postcss-shadow-dom.mjs';
import tailwindcss from '@tailwindcss/postcss';

export default {
  plugins: [tailwindcss(), tailwindShadowDom()],
};
