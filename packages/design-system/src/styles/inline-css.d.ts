/**
 * `?inline` を付けて import した CSS は、PostCSS（postcss.config.mjs）で処理された CSS の文字列になる。
 * 規約テストでアプリの本番ビルドと同じ出力を検査するために使う。
 */
declare module '*.css?inline' {
  const css: string;
  export default css;
}
