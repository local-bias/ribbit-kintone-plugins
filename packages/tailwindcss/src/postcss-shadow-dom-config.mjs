// @ts-check
/**
 * rsbuild（k2）が Shadow Root 向け CSS（`?inline`）を処理するための共通 PostCSS 設定。
 */
import tailwindcss from '@tailwindcss/postcss';
import tailwindShadowDom from './postcss-shadow-dom.mjs';

export default {
  plugins: [tailwindcss(), tailwindShadowDom()],
};
