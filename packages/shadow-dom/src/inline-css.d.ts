/**
 * `?inline` を付けて import した CSS は、ビルド時に処理された CSS の文字列になる。
 * rsbuild（k2）と Vite（Vitest）のどちらも対応している。
 */
declare module '*.css?inline' {
  const css: string;
  export default css;
}
